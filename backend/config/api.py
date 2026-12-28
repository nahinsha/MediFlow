from config.calendar import sunday_zero_weekday
from django.db import transaction,IntegrityError
from django.utils import timezone
from django.utils.dateparse import parse_date,parse_time
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.decorators import api_view,permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied,ValidationError
from accounts.models import User
from patients.models import Patient
from organization.models import DoctorBranch
from scheduling.models import DoctorSchedule,ScheduleException
from appointments.models import Appointment
from appointments import services as sv
from queue_management.models import QueueEntry
from notifications.models import Notification
from audit.models import AuditLog,log
def need(r,*roles):
    if r.user.role not in roles: raise PermissionDenied()
def req(d,*keys):
    missing=[k for k in keys if not d.get(k)]
    if missing: raise ValidationError({k:'Required.' for k in missing})
    return [d[k] for k in keys]
def when(d):
    day,start=req(d,'date','start'); day,start=parse_date(day),parse_time(start)
    if not day or not start: raise ValidationError('Invalid date or time.')
    return day,start
def mine(u,qs,p=''):
    f={'PATIENT':{p+'patient__user':u},'RECEPTIONIST':{p+'doctor_branch__branch':u.branch_id},'DOCTOR':{p+'doctor_branch__doctor__user':u},'ADMIN':{}}
    return qs.filter(**f[u.role])
class PatientIn(serializers.ModelSerializer):
    class Meta: model=Patient; fields=['id','full_name','phone','date_of_birth','gender','address']
@api_view(['POST'])
@permission_classes([AllowAny])
def register(r):
    name,email,password,phone=req(r.data,'name','email','password','phone')
    if len(password)<8: raise ValidationError('Password needs 8+ characters.')
    try:
        with transaction.atomic():
            u=User.objects.create_user(email,password,name=name,role='PATIENT'); Patient.objects.create(user=u,full_name=name,phone=phone)
    except IntegrityError: raise ValidationError('Email already registered.')
    return Response(status=201)
@api_view(['GET'])
def me(r): return Response({'name':r.user.name,'role':r.user.role})
@api_view(['GET','POST'])
def patients(r):
    need(r,'RECEPTIONIST','ADMIN')
    if r.method=='GET': return Response(PatientIn(Patient.objects.filter(phone__icontains=r.query_params.get('q',''))[:20],many=True).data)
    s=PatientIn(data=r.data); s.is_valid(raise_exception=True); d=s.validated_data
    same=Patient.objects.filter(phone=d['phone'])|Patient.objects.filter(full_name__iexact=d['full_name'],date_of_birth=d.get('date_of_birth'),date_of_birth__isnull=False)
    if same.exists() and not r.data.get('confirm'): return Response({'detail':'Possible duplicate patient.','matches':PatientIn(same,many=True).data},409)
    p=s.save(); log(r.user,'patient.create',p); return Response(PatientIn(p).data,201)
@api_view(['GET'])
def doctors(r):
    return Response([{'id':d.id,'label':f'{d.doctor.user.name} ({d.doctor.specialization}), {d.branch.name}'} for d in DoctorBranch.objects.filter(is_active=True,branch__is_active=True,doctor__is_active=True).select_related('doctor__user','branch')])
@api_view(['GET'])
def slots(r,pk):
    day=parse_date(r.query_params.get('date',''))
    if not day: raise ValidationError('date required')
    return Response([t.strftime('%H:%M') for t in sv.slots(get_object_or_404(DoctorBranch,pk=pk),day)])
def appt(a):
    q=getattr(a,'queueentry',None); info=None
    if q:
        ahead=QueueEntry.objects.filter(doctor_branch=q.doctor_branch_id,queue_date=q.queue_date,serial_number__lt=q.serial_number,status__in=['WAITING','CALLED','RECALLED','IN_CONSULTATION']).count() if q.status in ('WAITING','RECALLED') else 0
        info={'id':q.id,'serial':q.serial_number,'status':q.status,'ahead':ahead,'eta':ahead*15}
    return {'id':a.id,'patient':a.patient.full_name,'doctor':a.doctor.user.name,'branch':a.doctor_branch.branch.name,'date':str(a.appointment_date),'start':a.start_time.strftime('%H:%M'),'status':a.status,'queue':info}
@api_view(['GET','POST'])
def appointments(r):
    u=r.user
    if r.method=='GET':
        qs=mine(u,Appointment.objects.all()).select_related('patient','doctor__user','doctor_branch__branch','queueentry').order_by('-appointment_date','start_time')[:100]
        return Response([appt(a) for a in qs])
    need(r,'PATIENT','RECEPTIONIST','ADMIN'); day,start=when(r.data); db=get_object_or_404(DoctorBranch,pk=req(r.data,'doctor_branch')[0])
    if u.role=='RECEPTIONIST' and db.branch_id!=u.branch_id: raise PermissionDenied()
    p=get_object_or_404(Patient,user=u) if u.role=='PATIENT' else get_object_or_404(Patient,pk=req(r.data,'patient')[0])
    return Response(appt(sv.book(u,p,db.pk,day,start)),201)
@api_view(['POST'])
def appointment_action(r,pk,action):
    u=r.user; get_object_or_404(mine(u,Appointment.objects.all()),pk=pk)
    if action=='cancel': need(r,'PATIENT','RECEPTIONIST','ADMIN'); sv.cancel(u,pk)
    elif action=='reschedule': need(r,'PATIENT','RECEPTIONIST','ADMIN'); sv.reschedule(u,pk,*when(r.data))
    elif action=='check_in': need(r,'RECEPTIONIST','ADMIN'); sv.check_in(u,pk)
    else: raise ValidationError('Unknown action.')
    return Response({'ok':True})
@api_view(['POST'])
def queue_action(r,pk,action):
    if action not in sv.MOVES: raise ValidationError('Unknown action.')
    need(r,*(['DOCTOR'] if action in ('start','complete') else ['RECEPTIONIST','ADMIN']))
    get_object_or_404(mine(r.user,QueueEntry.objects.all(),'appointment__'),pk=pk); sv.move(r.user,pk,action); return Response({'ok':True})
class ScheduleIn(serializers.ModelSerializer):
    class Meta: model=DoctorSchedule; fields=['doctor_branch','day_of_week','start_time','end_time']
class ExceptionIn(serializers.ModelSerializer):
    class Meta: model=ScheduleException; fields=['doctor_branch','exception_date','exception_type','start_time','end_time','reason']
@api_view(['POST'])
def schedule_change(r,kind):
    need(r,'ADMIN'); cls={'weekly':ScheduleIn,'exception':ExceptionIn}.get(kind)
    if not cls: raise ValidationError('Unknown kind.')
    s=cls(data=r.data); s.is_valid(raise_exception=True); d=s.validated_data
    try:
        with transaction.atomic():
            db=sv.lock_db(d['doctor_branch'].pk)
            if kind=='exception' and d['exception_type']=='SPECIAL_HOURS':
                others=DoctorSchedule.objects.filter(doctor=db.doctor,is_active=True,day_of_week=sunday_zero_weekday(d['exception_date']),start_time__lt=d['end_time'],end_time__gt=d['start_time']).exclude(doctor_branch=db)
                if others.exists(): raise ValidationError('Doctor is at another branch during these hours.')
            obj=s.save(**({'doctor':db.doctor} if kind=='weekly' else {}))
            log(r.user,'schedule.create',obj); sv.flag_affected(r.user,db)
    except IntegrityError: raise ValidationError('Schedule overlaps or is invalid.')
    return Response(status=201)
@api_view(['POST'])
def schedule_off(r,pk):
    need(r,'ADMIN')
    with transaction.atomic():
        sch=get_object_or_404(DoctorSchedule,pk=pk); db=sv.lock_db(sch.doctor_branch_id); sch.is_active=False; sch.save(); log(r.user,'schedule.deactivate',sch); sv.flag_affected(r.user,db)
    return Response({'ok':True})
@api_view(['GET'])
def notifications(r):
    need(r,'PATIENT'); return Response(list(Notification.objects.filter(patient__user=r.user).order_by('-created_at').values('id','message','is_read')[:30]))
@api_view(['POST'])
def read_notification(r,pk):
    n=get_object_or_404(Notification,pk=pk,patient__user=r.user); n.is_read=True; n.read_at=timezone.now(); n.save(); return Response({'ok':True})
@api_view(['GET'])
def audit_logs(r):
    need(r,'ADMIN'); return Response(list(AuditLog.objects.order_by('-id').values()[:100]))
