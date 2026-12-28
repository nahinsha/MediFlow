from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User
@admin.register(User)
class A(UserAdmin):
    list_display=['email','name','role','branch']; ordering=['email']; search_fields=['email','name']
    fieldsets=[(None,{'fields':['email','password','name','role','branch','is_active','is_staff','is_superuser']})]
    add_fieldsets=[(None,{'fields':['email','name','role','branch','password1','password2']})]
