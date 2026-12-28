from django.conf import settings
from django.db import models
class AuditLog(models.Model):
    user=models.ForeignKey(settings.AUTH_USER_MODEL,models.SET_NULL,null=True,blank=True)
    action=models.CharField(max_length=100); entity_type=models.CharField(max_length=50); entity_id=models.BigIntegerField()
    changes=models.JSONField(null=True); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: indexes=[models.Index(fields=['entity_type','entity_id','created_at'])]
def log(user,action,obj,**changes): AuditLog.objects.create(user=user,action=action,entity_type=type(obj).__name__,entity_id=obj.pk,changes=changes or None)
