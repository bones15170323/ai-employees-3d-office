const paths = {
  announce:'M3 9h5l12-5v16L8 15H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM8 9v6m-4 0 2 6h4l-2-6M22 10v4',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6',
  send:'M21.5 2.5 15 21l-4-8-8-4 18.5-6.5ZM11 13 21 3',
  tasks:'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9Zm-1 11 3 3 5-6',
  chat:'M19 14h1a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v2M4 8h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7l-5 3V10a2 2 0 0 1 2-2ZM6 13.5h.1m3.4 0h.1m3.4 0h.1',
  view:'M8 3H4a1 1 0 0 0-1 1v4m18 0V4a1 1 0 0 0-1-1h-4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4M5 12q7-10 14 0-7 10-14 0Zm9 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  settings:'M10 2h4l.7 2.4 2.2 1.3 2.4-.6 2 3.5-1.7 1.9v3l1.7 1.9-2 3.5-2.4-.6-2.2 1.3L14 22h-4l-.7-2.4-2.2-1.3-2.4.6-2-3.5 1.7-1.9v-3L2.7 8.6l2-3.5 2.4.6 2.2-1.3ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  close:'M6 6l12 12M6 18 18 6', skip:'m5 5 10 7-10 7ZM19 5v14',
  mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0ZM12 6v4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6'
};
for (const el of document.querySelectorAll('[data-i]')) {
  el.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[el.dataset.i]}"/></svg>`);
  if(el.title) el.setAttribute('aria-label',el.title);
}
for(const el of document.querySelectorAll('.logo')) el.innerHTML=`<svg viewBox="0 0 40 40" aria-hidden="true" style="stroke:none">
<path fill="#6858f5" d="M20 1 38 11 20 21 2 11Z"/>
<path fill="#4336c9" d="M2 14 18.5 23.3V39L2 29.5Z"/>
<path fill="#907aff" d="M38 14 21.5 23.3V39L38 29.5Z"/>
<path fill="white" d="M20 5q.5 5.5 8 6-7.5.5-8 6-.5-5.5-8-6 7.5-.5 8-6"/>
</svg>`;
