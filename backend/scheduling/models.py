from django.conf import settings
from django.db import models
from organization.models import Doctor,DoctorBranch
class DoctorSchedule(models.Model):
    doctor=models.ForeignKey(Doctor,models.PROTECT)
    doctor_branch=models.ForeignKey(DoctorBranch,models.PROTECT)
    day_of_week=models.SmallIntegerField(); start_time=models.TimeField(); end_time=models.TimeField(); is_active=models.BooleanField(default=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
    class Meta:
        indexes=[models.Index(fields=['doctor_branch','day_of_week'])]
        constraints=[models.CheckConstraint(name='sch_time',condition=models.Q(start_time__lt=models.F('end_time'))),models.CheckConstraint(name='sch_day',condition=models.Q(day_of_week__gte=0,day_of_week__lte=6))]
class ScheduleException(models.Model):
    doctor_branch=models.ForeignKey(DoctorBranch,models.PROTECT)
    exception_date=models.DateField(); exception_type=models.CharField(max_length=20,choices=[('UNAVAILABLE',)*2,('SPECIAL_HOURS',)*2])
    start_time=models.TimeField(null=True,blank=True); end_time=models.TimeField(null=True,blank=True); reason=models.CharField(max_length=255,blank=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['doctor_branch','exception_date'],name='uq_exc'),
        models.CheckConstraint(name='exc_times',condition=models.Q(exception_type='UNAVAILABLE',start_time__isnull=True,end_time__isnull=True)|models.Q(exception_type='SPECIAL_HOURS',start_time__isnull=False,end_time__isnull=False,start_time__lt=models.F('end_time')))]
