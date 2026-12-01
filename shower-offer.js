const width = 1240;
const height = 1754;
const margin = 84;
const ink = '#302921';
const muted = '#62574c';

function wrap(ctx,text,maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function jpegPagesToPdf(images) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [0];
  let length = 0;
  function append(value) {
    const bytes = typeof value === 'string' ? encoder.encode(value) : value;
    parts.push(bytes);
    length += bytes.length;
  }
  function object(id,body,stream) {
    offsets[id] = length;
    append(id + ' 0 obj\n' + body);
    if (stream) {
      append('\nstream\n');
      append(stream);
      append('\nendstream');
    }
    append('\nendobj\n');
  }
  append('%PDF-1.4\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Count ' + images.length + ' /Kids [' +
    images.map((_,index) => (3+index*3) + ' 0 R').join(' ') + '] >>');
  images.forEach((image,index) => {
    const id = 3+index*3;
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /PageImage ' +
      (id+1) + ' 0 R >> >> /Contents ' + (id+2) + ' 0 R >>');
    object(id+1,'<< /Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + image.length + ' >>',image);
    const commands = encoder.encode('q 595.28 0 0 841.89 0 0 cm /PageImage Do Q');
    object(id+2,'<< /Length ' + commands.length + ' >>',commands);
  });
  const xref = length;
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10,'0') + ' 00000 n \n');
  append('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}

export async function makeShowerOffer({image,items,finish,total,note}) {
  const page = document.createElement('canvas');
  page.width = width;
  page.height = height;
  const ctx = page.getContext('2d',{alpha:false});
  function text(value,x,baseline,font,color = ink) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value,x,baseline);
  }

  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,width,height);
  ctx.textAlign = 'center';
  text('Коммерческое предложение',width/2,126,'600 48px serif');
  ctx.textAlign = 'left';

  const contentWidth = width-2*margin;
  const footerTop = 1490;
  const heroTop = 162;
  ctx.font = '23px sans-serif';
  const rows = items.map(item => {
    const lines = wrap(ctx,item.name,contentWidth-365);
    return {item,lines,height:43+lines.length*28};
  });
  const noteLines = note ? wrap(ctx,note,contentWidth) : [];
  const detailsHeight = 165 + rows.reduce((sum,row) => sum + row.height,0) + noteLines.length*28;
  const maxSceneHeight = Math.max(220,Math.min(735,footerTop-heroTop-detailsHeight-22));
  const scale = Math.min(contentWidth/image.width,maxSceneHeight/image.height);
  const sceneWidth = Math.round(image.width*scale);
  const sceneHeight = Math.round(image.height*scale);
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(margin,heroTop,contentWidth,sceneHeight);
  ctx.drawImage(image,(width-sceneWidth)/2,heroTop,sceneWidth,sceneHeight);

  const detailsTop = heroTop+sceneHeight+22;
  const detailScale = Math.min(1,(footerTop-detailsTop)/detailsHeight);
  ctx.save();
  ctx.translate(0,detailsTop);
  ctx.scale(1,detailScale);
  const date = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow'}).format(new Date());
  text(finish ? 'Отделка — ' + finish + '  ·  ' + date : date,margin,24,'24px sans-serif',muted);
  text('Состав комплекта',margin,77,'600 32px serif');
  let y = 93;
  for (const {item,lines,height:rowHeight} of rows) {
    ctx.fillStyle = '#e5ddd2';
    ctx.fillRect(margin,y,contentWidth,2);
    text(item.sku,margin,y+29,'600 23px sans-serif');
    ctx.textAlign = 'right';
    text(item.price,width-margin,y+29,'600 23px sans-serif');
    text(item.availability,width-margin,y+57,'22px sans-serif',muted);
    ctx.textAlign = 'left';
    lines.forEach((line,index) => text(line,margin,y+57+index*28,'23px sans-serif',muted));
    y += rowHeight;
  }
  text(total,margin,y+34,'600 30px sans-serif');
  noteLines.forEach((line,index) => text(line,margin,y+64+index*28,'23px sans-serif',muted));
  ctx.restore();

  ctx.fillStyle = '#e5ddd2';
  ctx.fillRect(margin,footerTop+12,contentWidth,2);
  text('Шоурумы в Нижнем Новгороде',margin,footerTop+52,'600 31px serif');
  text('Пр. Гагарина, 56 · Пн–пт 10:00–19:00 · Сб 10:00–18:00 · Воскресенье — выходной',margin,footerTop+94,'22px sans-serif');
  text('Ул. Бекетова, 13 · СЦ «Бекетов», 2-й этаж · Ежедневно 10:00–20:00',margin,footerTop+130,'24px sans-serif');
  text('+7 831 423-75-57  ·  +7 929 053-75-57 (Telegram и MAX)',margin,footerTop+170,'600 24px sans-serif');

  const jpeg = await new Promise(resolve => page.toBlob(resolve,'image/jpeg',.92));
  if (!jpeg) throw new Error('PDF image could not be encoded');
  return jpegPagesToPdf([new Uint8Array(await jpeg.arrayBuffer())]);
}
