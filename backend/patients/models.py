from django.conf import settings
from django.db import models
class Patient(models.Model):
    user=models.OneToOneField(settings.AUTH_USER_MODEL,models.SET_NULL,null=True,blank=True)
    full_name=models.CharField(max_length=150); phone=models.CharField(max_length=20,db_index=True)
    date_of_birth=models.DateField(null=True,blank=True); gender=models.CharField(max_length=20,blank=True); address=models.TextField(blank=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
