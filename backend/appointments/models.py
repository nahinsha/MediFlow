from django.conf import settings
from django.db import models
from organization.models import Doctor,DoctorBranch
from patients.models import Patient
ACTIVE=['BOOKED','CHECKED_IN','IN_CONSULTATION']
class Appointment(models.Model):
    patient=models.ForeignKey(Patient,models.PROTECT)
    doctor=models.ForeignKey(Doctor,models.PROTECT)
    doctor_branch=models.ForeignKey(DoctorBranch,models.PROTECT)
    appointment_date=models.DateField(); start_time=models.TimeField(); end_time=models.TimeField()
    status=models.CharField(max_length=30,default='BOOKED',choices=[(s,s) for s in ACTIVE+['COMPLETED','CANCELLED','NO_SHOW','NEEDS_RESCHEDULE']])
    booked_by=models.ForeignKey(settings.AUTH_USER_MODEL,models.PROTECT)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
    class Meta:
        indexes=[models.Index(fields=['doctor','appointment_date']),models.Index(fields=['patient','appointment_date'])]
        constraints=[models.UniqueConstraint(fields=['id','doctor_branch','appointment_date'],name='uq_appt_queue'),models.CheckConstraint(name='appt_time',condition=models.Q(start_time__lt=models.F('end_time')))]
