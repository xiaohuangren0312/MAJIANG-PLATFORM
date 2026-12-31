from django.contrib.auth import get_user_model
from django.test import TestCase
from .home_layout import validate, ZONES
from .domain import Invalid


class DesignerTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('designer',is_superuser=True)
        self.client.force_login(self.user)

    def test_designer_permissions(self):
        self.assertContains(self.client.get('/manage/pages/'), '页面编排')
        for page in ZONES:
            self.assertContains(self.client.get(f'/manage/pages/{page}/'), '观众页面画布')
        self.assertEqual(self.client.get('/manage/home-layout/preview/')['X-Frame-Options'],'SAMEORIGIN')
        self.client.force_login(get_user_model().objects.create_user('ordinary'))
        for url in ['/manage/pages/','/manage/pages/home/','/manage/home-layout/preview/']:
            self.assertEqual(self.client.get(url).status_code,403)

    def test_all_schemas(self):
        for key, zones in ZONES.items():
            for device,cols in [('mobile',4),('desktop',12)]:
                items=[dict(id=id,x=0,y=i*10,w=cols,h=10) for i,(id,_,_) in enumerate(zones)]
                validate(key,{device:items})
                items[1]['y']=0
                with self.assertRaises(Invalid):
                    validate(key,{device:items})

    def test_out_of_range(self):
        row = dict(id='ranking',x=0,y=0,w=6,h=12)
        for changes in [dict(x=True),dict(x=-1),dict(y=-1),dict(w=13),dict(h=0),
                        dict(id='script'),dict(w=2),dict(html='unsafe'),dict(y=99999)]:
            with self.assertRaises(Invalid):
                validate('home',dict(desktop=[dict(row,**changes)]))
        with self.assertRaises(Invalid):
            validate('header',dict(desktop=[dict(row,id='banner')]))
        with self.assertRaises(Invalid):
            validate('home',dict(mobile=[row]))

    def test_no_draft_in_public_feed(self):
        url='/api/page-layouts/home/'
        layout={'desktop':[dict(id='ranking',x=0,y=0,w=6,h=12)]}
        for rev,action in enumerate(['draft','publish','rollback']):
            response=self.client.post(url,dict(action=action,revision=rev,layout=layout,source=0),
                                      content_type='application/json')
            self.assertEqual(response.status_code,200,response.content)
            data=self.client.get('/home-layout.json').json()
            self.assertEqual(data['home']['layout'],layout if rev==1 else {})
            self.assertEqual(data['schedule'],dict(version=0,layout={}))
