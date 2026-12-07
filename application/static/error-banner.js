function showPageError(host,text,action){
 host.replaceChildren();host.hidden=!text;
 if(!text)return;
 host.append(document.createTextNode(text));
 if(action){const control=document.createElement(action.href?'a':'button');control.textContent=action.label;
  if(action.href)control.href=action.href;else{control.type='button';control.onclick=action.run}
  host.append(' ',control);
 }
}
