import os
from django.core.management.base import BaseCommand
from django.db import transaction
from accounts.models import User
from patients.models import Patient
from organization.models import Branch,Doctor,DoctorBranch
from scheduling.models import DoctorSchedule
class Command(BaseCommand):
    @transaction.atomic
    def handle(self,*a,**k):
        if User.objects.exists(): return
        pw=os.environ['SEED_PASSWORD']
        b1=Branch.objects.create(name='Dhanmondi',address='Fictional Road 1'); b2=Branch.objects.create(name='Uttara',address='Fictional Road 2')
        def user(e,n,r,**x): return User.objects.create_user(e,pw,name=n,role=r,**x)
        User.objects.create_superuser('admin@demo.test',pw,name='Demo Admin')
        user('reception@demo.test','Demo Receptionist','RECEPTIONIST',branch=b1)
        d=Doctor.objects.create(user=user('doctor@demo.test','Dr. Demo Rahman','DOCTOR'),specialization='Medicine')
        for branch,s,e in ((b1,'09:00','14:00'),(b2,'15:00','23:00')):
            db=DoctorBranch.objects.create(doctor=d,branch=branch)
            for day in range(7): DoctorSchedule.objects.create(doctor=d,doctor_branch=db,day_of_week=day,start_time=s,end_time=e)
        Patient.objects.create(user=user('patient@demo.test','Demo Patient','PATIENT'),full_name='Demo Patient',phone='01700000000')
