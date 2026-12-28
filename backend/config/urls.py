from django.contrib import admin
from django.urls import path
from rest_framework.authtoken.views import obtain_auth_token
from drf_spectacular.views import SpectacularAPIView,SpectacularSwaggerView
from . import api
urlpatterns=[path('admin/',admin.site.urls),path('api/login/',obtain_auth_token),path('api/register/',api.register),path('api/me/',api.me),
 path('api/patients/',api.patients),path('api/doctors/',api.doctors),path('api/doctors/<int:pk>/slots/',api.slots),
 path('api/appointments/',api.appointments),path('api/appointments/<int:pk>/<str:action>/',api.appointment_action),path('api/queue/<int:pk>/<str:action>/',api.queue_action),
 path('api/schedules/<int:pk>/off/',api.schedule_off),path('api/schedules/<str:kind>/',api.schedule_change),
 path('api/notifications/',api.notifications),path('api/notifications/<int:pk>/read/',api.read_notification),path('api/audit/',api.audit_logs),
 path('api/schema/',SpectacularAPIView.as_view(),name='schema'),path('api/docs/',SpectacularSwaggerView.as_view(url_name='schema'))]
