"""Styled OOXML view of the existing frozen CSV export; no recalculation of results."""
import csv
import io
import math
import re
import unicodedata
from datetime import datetime, date, timezone, timedelta
from decimal import Decimal, InvalidOperation
from zipfile import ZipFile, ZIP_DEFLATED
from xml.etree.ElementTree import Element, SubElement, tostring

NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
SECTIONS = {'最终排名','全部个人累计','报名名单','计分规则','阶段结转','赛程与逐场战果','罚分与役满','队伍名单','选手名单','羁绊阶段登记','各阶段排行榜','逐场战果','赛程','历史更正记录'}
NUMERIC = {'名次','场数','一位','二位','三位','四位','平均顺位','起始点','返点','终局点数','顺位','规则版本','版本','场次','分值PT或倍数'}

def node(parent, tag, **attrs):
    return SubElement(parent, tag, {k: str(v) for k,v in attrs.items()})

def xml(root):
    return tostring(root, encoding='utf-8', xml_declaration=True)

def column(n):
    name = ''
    while n:
        n, r = divmod(n-1, 26)
        name = chr(65+r)+name
    return name

def clean(value):
    # CSV formula-injection escaping is unnecessary for explicit inline strings.
    if value.startswith("'") and value[1:].lstrip().startswith(('=', '+', '-', '@')):
        value = value[1:]
    return ''.join(c for c in value if c in '\t\n\r' or 32 <= ord(c) <= 0xD7FF or 0xE000 <= ord(c) <= 0xFFFD or 0x10000 <= ord(c) <= 0x10FFFF)

def sections(content):
    result = [('赛事概览', ['项目','内容'], [])]
    current = result[0][2]
    header_pending = False
    for values in csv.reader(io.StringIO(content.lstrip('\ufeff'))):
        if not values:
            continue
        if len(values) == 1 and values[0] in SECTIONS:
            result.append((values[0], [], []))
            header_pending = True
        elif header_pending:
            result[-1][1].extend(values)
            current = result[-1][2]
            header_pending = False
        else:
            current.append(values)
    return result

def typed(value, header):
    value = clean(value)
    if header in NUMERIC or header.endswith('PT'):
        try:
            number = Decimal(value)
            if number.is_finite():
                return 'n', str(number), 2 if 'PT' in header else 3 if header == '平均顺位' or number != number.to_integral_value() else 1
        except InvalidOperation:
            pass
    if header == '日期':
        try:
            return 'n', str((date.fromisoformat(value)-date(1899,12,30)).days), 4
        except ValueError:
            pass
    if header == '时间':
        try:
            if 'T' in value or len(value)>10:
                dt=datetime.fromisoformat(value.replace('Z','+00:00'))
                if dt.tzinfo:dt=dt.astimezone(timezone(timedelta(hours=8))).replace(tzinfo=None)
                return 'n', str((dt-datetime(1899,12,30)).total_seconds()/86400), 6
            dt=datetime.strptime(value,'%H:%M')
            return 'n', str((dt.hour*60+dt.minute)/1440), 5
        except ValueError:
            pass
    return 'inlineStr', value, 0

def styles():
    root=Element('styleSheet',xmlns=NS)
    formats=node(root,'numFmts',count=6)
    for i,code in enumerate(['#,##0','0.0;[Red]-0.0;0.0','0.00','yyyy-mm-dd','hh:mm','yyyy-mm-dd hh:mm'],164):
        node(formats,'numFmt',numFmtId=i,formatCode=code)
    fonts=node(root,'fonts',count=4)
    for size,color,bold in [(11,'FF302D28',False),(11,'FFFFFFFF',True),(17,'FF42392D',True),(10,'FF7C7265',False)]:
        font=node(fonts,'font');node(font,'sz',val=size);node(font,'color',rgb=color);node(font,'name',val='Microsoft YaHei')
        if bold:node(font,'b')
    fills=node(root,'fills',count=4)
    node(node(fills,'fill'),'patternFill',patternType='none')
    node(node(fills,'fill'),'patternFill',patternType='gray125')
    for color in ['FF51483C','FFF5F2EC']:
        pattern=node(node(fills,'fill'),'patternFill',patternType='solid');node(pattern,'fgColor',rgb=color);node(pattern,'bgColor',indexed=64)
    borders=node(root,'borders',count=1);border=node(borders,'border')
    for side in ['left','right','top','bottom','diagonal']:node(border,side)
    base=node(root,'cellStyleXfs',count=1);node(base,'xf',numFmtId=0,fontId=0,fillId=0,borderId=0)
    xfs=node(root,'cellXfs',count=18)
    # 0 body; 1 title; 2 context; 3 header; 4..17 body variants.
    for font,fill in [(0,0),(2,0),(3,0),(1,2)]:
        xf=node(xfs,'xf',numFmtId=0,fontId=font,fillId=fill,borderId=0,xfId=0,applyFont=1,applyFill=1,applyAlignment=1)
        node(xf,'alignment',vertical='center',horizontal='center' if font==1 else 'left',wrapText=1 if font==1 else 0)
    for stripe in range(2):
        for kind in range(7):
            xf=node(xfs,'xf',numFmtId=0 if kind==0 else 163+kind,fontId=0,fillId=3 if stripe else 0,borderId=0,xfId=0,applyNumberFormat=1,applyFill=1,applyAlignment=1)
            node(xf,'alignment',vertical='center',horizontal='left' if kind==0 else 'right',wrapText=1,indent=1)
    cs=node(root,'cellStyles',count=1);node(cs,'cellStyle',name='Normal',xfId=0,builtinId=0)
    return xml(root)

def display_width(value):
    return max((sum(2 if unicodedata.east_asian_width(c) in 'WF' else 1 for c in line) for line in str(value).splitlines()),default=0)

def worksheet(title,headers,rows,event_name):
    count=len(headers);last=column(count);end=max(5,4+len(rows))
    widths=[]
    for index,header in enumerate(headers):
        measured=max([display_width(header)]+[display_width(clean(r[index])) for r in rows if index<len(r)])+3
        widths.append(min(44,max(12,measured)))
    if title=='赛事概览':widths=[20,75]
    root=Element('worksheet',xmlns=NS)
    props=node(root,'sheetPr');node(props,'pageSetUpPr',fitToPage=0 if count>12 else 1)
    node(root,'dimension',ref=f'A1:{last}{end}')
    views=node(root,'sheetViews');view=node(views,'sheetView',workbookViewId=0,showGridLines=0,zoomScale=90)
    if title!='赛事概览':
        node(view,'pane',xSplit=1,ySplit=4,topLeftCell='B5',activePane='bottomRight',state='frozen')
        node(view,'selection',pane='bottomRight',activeCell='B5',sqref='B5')
    node(root,'sheetFormatPr',defaultRowHeight=25)
    cols=node(root,'cols')
    for i,width in enumerate(widths,1):node(cols,'col',min=i,max=i,width=width,customWidth=1)
    data=node(root,'sheetData')
    def cell(row,index,value,style=0,kind='inlineStr'):
        c=node(row,'c',r=f'{column(index)}{row.attrib["r"]}',s=style,t=kind)
        if kind=='n':node(c,'v').text=value
        else:node(node(c,'is'),'t',**{'xml:space':'preserve'}).text=clean(value)
    r=node(data,'row',r=2,ht=30,customHeight=1);cell(r,1,title,1)
    r=node(data,'row',r=3,ht=24,customHeight=1);cell(r,1,event_name,2)
    r=node(data,'row',r=4,ht=30,customHeight=1)
    for i,h in enumerate(headers,1):cell(r,i,h,3)
    for i,values in enumerate(rows,5):
        lines=max([1]+[math.ceil(display_width(clean(v))/max(8,widths[j]-2)) for j,v in enumerate(values) if j<count])
        r=node(data,'row',r=i,ht=max(25,lines*16+8),customHeight=1)
        for j,header in enumerate(headers):
            value=values[j] if j<len(values) else ''
            kind,value,fmt=typed(value,header)
            cell(r,j+1,value,4+((i-5)%2)*7+fmt,kind)
    if not rows:
        r=node(data,'row',r=5,ht=25,customHeight=1);cell(r,1,'暂无记录',2)
    if title!='赛事概览' and rows:node(root,'autoFilter',ref=f'A4:{last}{end}')
    node(root,'printOptions',horizontalCentered=1)
    node(root,'pageMargins',left=.3,right=.3,top=.45,bottom=.45,header=.2,footer=.2)
    node(root,'pageSetup',paperSize=8 if count>12 else 9,orientation='landscape' if count>5 else 'portrait',fitToWidth=0 if count>12 else 1,fitToHeight=0,scale=85 if count>12 else 100)
    footer=node(root,'headerFooter');node(footer,'oddFooter').text='&L'+title+'&R第 &P 页 / 共 &N 页'
    return xml(root),end

def workbook_bytes(content):
    parts=sections(content)
    event_name=parts[0][2][0][1] if parts[0][2] and len(parts[0][2][0])>1 else '赛事归档'
    out=io.BytesIO()
    wb=Element('workbook',xmlns=NS,**{'xmlns:r':REL});sheets=node(wb,'sheets');names=node(wb,'definedNames')
    rels=Element('Relationships',xmlns='http://schemas.openxmlformats.org/package/2006/relationships')
    types=Element('Types',xmlns='http://schemas.openxmlformats.org/package/2006/content-types')
    node(types,'Default',Extension='rels',ContentType='application/vnd.openxmlformats-package.relationships+xml')
    node(types,'Default',Extension='xml',ContentType='application/xml')
    node(types,'Override',PartName='/xl/workbook.xml',ContentType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')
    node(types,'Override',PartName='/xl/styles.xml',ContentType='application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml')
    with ZipFile(out,'w',ZIP_DEFLATED) as archive:
        for i,(title,headers,rows) in enumerate(parts,1):
            body,end=worksheet(title,headers,rows,event_name)
            archive.writestr(f'xl/worksheets/sheet{i}.xml',body)
            node(sheets,'sheet',name=title,sheetId=i,**{'r:id':f'rId{i}'})
            node(rels,'Relationship',Id=f'rId{i}',Type=REL+'/worksheet',Target=f'worksheets/sheet{i}.xml')
            node(types,'Override',PartName=f'/xl/worksheets/sheet{i}.xml',ContentType='application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml')
            node(names,'definedName',name='_xlnm.Print_Area',localSheetId=i-1).text=f"'{title}'!$A$1:${column(len(headers))}${end}"
            node(names,'definedName',name='_xlnm.Print_Titles',localSheetId=i-1).text=f"'{title}'!$1:$4"+(f",'{title}'!$A:$B" if len(headers)>12 else '')
        node(rels,'Relationship',Id='styles',Type=REL+'/styles',Target='styles.xml')
        archive.writestr('xl/workbook.xml',xml(wb));archive.writestr('xl/_rels/workbook.xml.rels',xml(rels));archive.writestr('xl/styles.xml',styles());archive.writestr('[Content_Types].xml',xml(types))
        package=Element('Relationships',xmlns='http://schemas.openxmlformats.org/package/2006/relationships');node(package,'Relationship',Id='workbook',Type=REL+'/officeDocument',Target='xl/workbook.xml');archive.writestr('_rels/.rels',xml(package))
    return out.getvalue()
