from django.contrib.auth.models import AbstractUser,BaseUserManager
from django.db import models
class UserManager(BaseUserManager):
    def create_user(self,email,password=None,**f):
        if not email or not f.get('role'): raise ValueError('email and role required')
        u=self.model(email=email.lower(),**f); u.set_password(password); u.save(); return u
    def create_superuser(self,email,password=None,**f):
        f.update(is_staff=True,is_superuser=True); f.setdefault('role','ADMIN')
        return self.create_user(email,password,**f)
class User(AbstractUser):
    class Role(models.TextChoices): PATIENT='PATIENT'; RECEPTIONIST='RECEPTIONIST'; DOCTOR='DOCTOR'; ADMIN='ADMIN'
    username=first_name=last_name=None
    name=models.CharField(max_length=150); email=models.EmailField(unique=True)
    role=models.CharField(max_length=20,choices=Role.choices)
    branch=models.ForeignKey('organization.Branch',models.PROTECT,null=True,blank=True)
    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)
    USERNAME_FIELD='email'; REQUIRED_FIELDS=['name','role']; objects=UserManager()
    class Meta: constraints=[models.CheckConstraint(name='user_role',condition=models.Q(role__in=['PATIENT','RECEPTIONIST','DOCTOR','ADMIN']))]

