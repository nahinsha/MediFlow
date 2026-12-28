from django.conf import settings
from django.db import models
from patients.models import Patient
from appointments.models import Appointment
class Notification(models.Model):
    patient=models.ForeignKey(Patient,models.PROTECT)
    appointment=models.ForeignKey(Appointment,models.SET_NULL,null=True,blank=True)
    notification_type=models.CharField(max_length=30,default='SCHEDULE_CHANGED'); message=models.TextField()
    is_read=models.BooleanField(default=False); read_at=models.DateTimeField(null=True); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: indexes=[models.Index(fields=['patient','created_at'])]
