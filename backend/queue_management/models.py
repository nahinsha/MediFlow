from django.conf import settings
from django.db import models
from organization.models import Doctor,DoctorBranch
from appointments.models import Appointment
class QueueEntry(models.Model):
    appointment=models.OneToOneField(Appointment,models.PROTECT)
    doctor_branch=models.ForeignKey(DoctorBranch,models.PROTECT)
    queue_date=models.DateField(); serial_number=models.PositiveIntegerField()
    status=models.CharField(max_length=20,default='WAITING',choices=[(s,s) for s in 'WAITING CALLED SKIPPED RECALLED IN_CONSULTATION COMPLETED NO_SHOW CANCELLED'.split()])
    checked_in_at=models.DateTimeField(auto_now_add=True); called_at=models.DateTimeField(null=True); consultation_started_at=models.DateTimeField(null=True); completed_at=models.DateTimeField(null=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['doctor_branch','queue_date','serial_number'],name='uq_serial')]
