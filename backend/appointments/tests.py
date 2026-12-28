from config.calendar import sunday_zero_weekday
from datetime import timedelta,time
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from accounts.models import User
from patients.models import Patient
from organization.models import Branch,Doctor,DoctorBranch
from scheduling.models import DoctorSchedule
from appointments import services as sv
class Rules(TestCase):
    def setUp(self):
        self.u=User.objects.create_user('p@t.test','pass12345',name='P',role='PATIENT'); self.p=Patient.objects.create(user=self.u,full_name='P',phone='1')
        d=Doctor.objects.create(user=User.objects.create_user('d@t.test','pass12345',name='D',role='DOCTOR'),specialization='X')
        self.db=DoctorBranch.objects.create(doctor=d,branch=Branch.objects.create(name='A',address='a'))
        self.day=timezone.localdate()+timedelta(days=1)
        DoctorSchedule.objects.create(doctor=d,doctor_branch=self.db,day_of_week=sunday_zero_weekday(self.day),start_time=time(9),end_time=time(10))
    def book(self): return sv.book(self.u,self.p,self.db.pk,self.day,time(9))
    def test_no_double_booking(self):
        self.book()
        with self.assertRaises(sv.Conflict): self.book()
    def test_cancel_frees_slot(self):
        sv.cancel(self.u,self.book().pk); self.book()
    def test_schedule_change_flags(self):
        a=self.book(); DoctorSchedule.objects.update(is_active=False); sv.flag_affected(None,self.db); a.refresh_from_db()
        self.assertEqual(a.status,'NEEDS_RESCHEDULE')
    def test_auth(self):
        c=APIClient(); self.assertEqual(c.get('/api/audit/').status_code,401); c.force_authenticate(self.u); self.assertEqual(c.get('/api/audit/').status_code,403)

class WeekdayMappingTests(TestCase):
    def test_sunday_is_zero(self):
        from datetime import date
        from config.calendar import sunday_zero_weekday
        self.assertEqual(sunday_zero_weekday(date(2026, 12, 27)), 0)

    def test_monday_is_one(self):
        from datetime import date
        from config.calendar import sunday_zero_weekday
        self.assertEqual(sunday_zero_weekday(date(2026, 12, 28)), 1)

    def test_saturday_is_six(self):
        from datetime import date
        from config.calendar import sunday_zero_weekday
        self.assertEqual(sunday_zero_weekday(date(2027, 1, 2)), 6)
