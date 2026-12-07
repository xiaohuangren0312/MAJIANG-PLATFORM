import io
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from django.test import SimpleTestCase, TestCase
from django.contrib.auth import get_user_model
from .archive_workbook import workbook_bytes, sections
from .models import Event
from .domain import initial

NS={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
SAMPLE="赛事,排版测试\n类型,个人赛\n\n最终排名\n名次,对象,竞技分PT,阶段净分PT,带入PT\n1,'=SUM(A1),12.3,-4.5,0\n2,00123,未知,0,0\n\n阶段结转\n源阶段,目标阶段,对象,带入PT\n\n赛程与逐场战果\n对局ID,日期,时间,终局点数\n00001,2026-11-03,19:30,30000\n"
class WorkbookTests(SimpleTestCase):
 def test_values_formats_freeze_filter_and_no_formulas(self):
  with ZipFile(io.BytesIO(workbook_bytes(SAMPLE))) as z:
   for name in z.namelist():ET.fromstring(z.read(name))
   root=ET.fromstring(z.read('xl/worksheets/sheet2.xml'))
   cells={c.get('r'):c for c in root.findall('.//s:c',NS)}
   self.assertEqual(cells['B5'].find('s:is/s:t',NS).text,'=SUM(A1)')
   self.assertEqual(cells['B6'].find('s:is/s:t',NS).text,'00123')
   self.assertEqual(cells['C6'].find('s:is/s:t',NS).text,'未知')
   self.assertEqual(cells['D5'].find('s:v',NS).text,'-4.5')
   self.assertFalse(root.findall('.//s:f',NS))
   self.assertEqual(root.find('s:sheetViews/s:sheetView/s:pane',NS).get('topLeftCell'),'B5')
   self.assertEqual(root.find('s:autoFilter',NS).get('ref'),'A4:E6')
   self.assertEqual(root.find('s:pageSetup',NS).get('fitToHeight'),'0')
   empty=ET.fromstring(z.read('xl/worksheets/sheet3.xml'))
   self.assertIn('暂无记录',''.join(empty.itertext()))
   dates=ET.fromstring(z.read('xl/worksheets/sheet4.xml'))
   self.assertEqual(dates.find('.//s:c[@r="A5"]',NS).get('t'),'inlineStr')
   self.assertEqual(dates.find('.//s:c[@r="B5"]',NS).get('t'),'n')

class ArchiveDownloadTests(TestCase):
 def setUp(self):
  U=get_user_model();self.owner=U.objects.create_user('xlsx-owner');self.other=U.objects.create_user('xlsx-other');self.root=U.objects.create_user('xlsx-root',is_superuser=True)
  d=initial();d['archiveRevision']={'csvExport':SAMPLE};self.event=Event.objects.create(name='未发布的新名字',kind='personal',document=d);self.event.editors.add(self.owner)
 def test_same_permissions_and_frozen_revision(self):
  url=f'/api/events/{self.event.pk}/archive.xlsx'
  self.assertEqual(self.client.get(url).status_code,302)
  self.client.force_login(self.other);self.assertEqual(self.client.get(url).status_code,404)
  for user in [self.owner,self.root]:
   self.client.force_login(user);res=self.client.get(url);self.assertEqual(res.status_code,200)
   self.assertIn('spreadsheetml',res['Content-Type']);self.assertEqual(res['Cache-Control'],'private, no-store')
   with ZipFile(io.BytesIO(res.content)) as z:
    text=''.join(ET.fromstring(z.read('xl/worksheets/sheet1.xml')).itertext());self.assertIn('排版测试',text);self.assertNotIn('未发布的新名字',text)
   csv=self.client.get(f'/api/events/{self.event.pk}/archive.csv');self.assertEqual(csv.content.decode('utf-8-sig'),SAMPLE)
  self.event.refresh_from_db();self.assertEqual(self.event.document['archiveRevision']['csvExport'],SAMPLE)
 def test_unarchived_has_no_export(self):
  self.event.document=initial();self.event.save();self.client.force_login(self.root)
  self.assertEqual(self.client.get(f'/api/events/{self.event.pk}/archive.xlsx').status_code,404)
