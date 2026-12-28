from config.calendar import sunday_zero_weekday
from datetime import datetime,timedelta
from django.db import transaction,IntegrityError
from django.utils import timezone
from rest_framework.exceptions import APIException,ValidationError
from .models import Appointment,ACTIVE
from organization.models import DoctorBranch
from scheduling.models import DoctorSchedule,ScheduleException
from queue_management.models import QueueEntry
from notifications.models import Notification
from audit.models import log
class Conflict(APIException): status_code=409; default_detail='That slot was just taken.'
STEP=timedelta(minutes=15)
def windows(db,day):
    e=ScheduleException.objects.filter(doctor_branch=db,exception_date=day).first()
    if e: return [] if e.exception_type=='UNAVAILABLE' else [(e.start_time,e.end_time)]
    return list(DoctorSchedule.objects.filter(doctor_branch=db,day_of_week=sunday_zero_weekday(day),is_active=True).values_list('start_time','end_time'))
def slots(db,day,exclude=None):
    if not(db.is_active and db.branch.is_active and db.doctor.is_active): return []
    busy=list(Appointment.objects.filter(doctor=db.doctor,appointment_date=day,status__in=ACTIVE).exclude(pk=exclude).values_list('start_time','end_time'))
    now=timezone.localtime().replace(tzinfo=None); out=[]
    for a,b in windows(db,day):
        t=datetime.combine(day,a)
        while t+STEP<=datetime.combine(day,b):
            s,e=t.time(),(t+STEP).time()
            if t>now and not any(s<y and e>x for x,y in busy): out.append(s)
            t+=STEP
    return sorted(out)
def lock_db(pk): return DoctorBranch.objects.select_for_update().get(pk=pk)
def end_of(day,start): return (datetime.combine(day,start)+STEP).time()
@transaction.atomic
def book(user,patient,db_id,day,start):
    db=lock_db(db_id)
    if start not in slots(db,day): raise Conflict()
    try:
        with transaction.atomic(): a=Appointment.objects.create(patient=patient,doctor=db.doctor,doctor_branch=db,appointment_date=day,start_time=start,end_time=end_of(day,start),booked_by=user)
    except IntegrityError: raise Conflict()
    log(user,'appointment.book',a); return a
def locked(pk): return Appointment.objects.select_for_update().get(pk=pk)
@transaction.atomic
def reschedule(user,pk,day,start):
    lock_db(Appointment.objects.get(pk=pk).doctor_branch_id); a=locked(pk)
    if a.status not in ('BOOKED','NEEDS_RESCHEDULE'): raise ValidationError('This appointment cannot be rescheduled.')
    if start not in slots(a.doctor_branch,day,a.pk): raise Conflict()
    old=f'{a.appointment_date} {a.start_time}'
    a.appointment_date,a.start_time,a.end_time,a.status=day,start,end_of(day,start),'BOOKED'
    try:
        with transaction.atomic(): a.save()
    except IntegrityError: raise Conflict()
    log(user,'appointment.reschedule',a,old=old,new=f'{day} {start}'); return a
@transaction.atomic
def cancel(user,pk):
    a=locked(pk)
    if a.status not in ('BOOKED','CHECKED_IN','NEEDS_RESCHEDULE'): raise ValidationError('This appointment cannot be cancelled.')
    old,a.status=a.status,'CANCELLED'; a.save()
    QueueEntry.objects.filter(appointment=a).update(status='CANCELLED',updated_at=timezone.now())
    log(user,'appointment.cancel',a,old=old,new='CANCELLED'); return a
@transaction.atomic
def check_in(user,pk):
    lock_db(Appointment.objects.get(pk=pk).doctor_branch_id); a=locked(pk)
    if a.status!='BOOKED' or a.appointment_date!=timezone.localdate(): raise ValidationError('Only a booked appointment for today can be checked in.')
    last=QueueEntry.objects.filter(doctor_branch=a.doctor_branch,queue_date=a.appointment_date).order_by('-serial_number').first()
    q=QueueEntry.objects.create(appointment=a,doctor_branch=a.doctor_branch,queue_date=a.appointment_date,serial_number=last.serial_number+1 if last else 1)
    a.status='CHECKED_IN'; a.save(); log(user,'queue.check_in',q); return q
MOVES={'call':(['WAITING','RECALLED'],'CALLED'),'skip':(['WAITING','CALLED','RECALLED'],'SKIPPED'),'recall':(['SKIPPED'],'RECALLED'),
 'start':(['CALLED'],'IN_CONSULTATION'),'complete':(['IN_CONSULTATION'],'COMPLETED'),'no_show':(['WAITING','CALLED','SKIPPED','RECALLED'],'NO_SHOW')}
@transaction.atomic
def move(user,pk,action):
    a=locked(QueueEntry.objects.get(pk=pk).appointment_id); q=QueueEntry.objects.select_for_update().get(pk=pk)
    allowed,new=MOVES[action]
    if q.status not in allowed: raise ValidationError(f'Cannot {action} from {q.status}.')
    old,q.status=q.status,new
    field={'CALLED':'called_at','IN_CONSULTATION':'consultation_started_at','COMPLETED':'completed_at'}.get(new)
    if field: setattr(q,field,timezone.now())
    q.save()
    if new in ('IN_CONSULTATION','COMPLETED','NO_SHOW'): a.status=new; a.save()
    log(user,'queue.'+action,q,old=old,new=new); return q
def flag_affected(user,db):
    for a in Appointment.objects.select_for_update().filter(doctor_branch=db,status='BOOKED',appointment_date__gte=timezone.localdate()):
        if any(s<=a.start_time and a.end_time<=e for s,e in windows(db,a.appointment_date)): continue
        a.status='NEEDS_RESCHEDULE'; a.save()
        Notification.objects.create(patient=a.patient,appointment=a,message=f'Schedule changed. Please reschedule your {a.appointment_date} {a.start_time:%H:%M} appointment.')
        log(user,'appointment.needs_reschedule',a,old='BOOKED',new=a.status)
