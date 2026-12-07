from django.test import TestCase
from django.contrib.auth import get_user_model
from .domain import initial, Invalid
from .models import Event, Audit
from .coach_deletion import delete_account

class CoachDeletionTests(TestCase):
    def setUp(self):
        U=get_user_model()
        self.actor=U.objects.create_user('editor')
        self.user=U.objects.create_user('local-coach')
        self.key=str(self.user.pk)
        doc=initial();doc['coachAccounts']={self.key:{'username':self.user.username,'active':True}}
        self.event=Event.objects.create(name='league',kind='team',document=doc)
        self.event.editors.add(self.actor)
    def delete(self,revision=1):
        return delete_account(self.event,self.actor,{'revision':revision,'userId':self.key})
    def test_delete_frees_name_and_audits(self):
        self.assertEqual(self.delete().status_code,200)
        self.event.refresh_from_db()
        self.assertNotIn(self.key,self.event.document['coachAccounts'])
        self.assertTrue(Audit.objects.filter(actor=self.actor,action='coach-account-delete').exists())
        get_user_model().objects.create_user('local-coach')
    def test_other_event_and_stale_revision(self):
        self.assertEqual(self.delete(0).status_code,409)
        Event.objects.create(name='other',kind='team',document=self.event.document)
        with self.assertRaises(Invalid): self.delete()
        self.assertTrue(get_user_model().objects.filter(pk=self.user.pk).exists())
    def test_protected_history_preserves_grant(self):
        Audit.objects.create(event=self.event,actor=self.user,action='prior',revision=1,before={},after={})
        with self.assertRaises(Invalid): self.delete()
        self.event.refresh_from_db()
        self.assertIn(self.key,self.event.document['coachAccounts'])
