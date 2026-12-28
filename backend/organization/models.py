from django.conf import settings
from django.db import models
class Doctor(models.Model):
    user=models.OneToOneField(settings.AUTH_USER_MODEL,models.PROTECT)
    specialization=models.CharField(max_length=150); qualification=models.CharField(max_length=255,blank=True); phone=models.CharField(max_length=20,blank=True); is_active=models.BooleanField(default=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.name} ({self.specialization})"

class Branch(models.Model):
    name=models.CharField(max_length=150); address=models.TextField(); phone=models.CharField(max_length=20,blank=True); is_active=models.BooleanField(default=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
    def __str__(self): return self.name
class DoctorBranch(models.Model):
    doctor=models.ForeignKey(Doctor,models.PROTECT)
    branch=models.ForeignKey(Branch,models.PROTECT)
    is_active=models.BooleanField(default=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['doctor','branch'],name='uq_doc_branch'),models.UniqueConstraint(fields=['id','doctor'],name='uq_db_doc')]

    def __str__(self):
        return f"{self.doctor} - {self.branch}"
