// Rendered at build time only. The JPEG compositor supplies the text and the actual garage parts.
export async function drawDaily(canvas, path, logo, room, panel) {
  const load = async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  };
  const mark = logo.cloneNode(true);
  mark.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  mark.setAttribute('fill', 'white');
  mark.setAttribute('width', 784);
  mark.setAttribute('height', 160);
  const [art, brand] = await Promise.all([load(path), load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mark.outerHTML))]);
  const g = canvas.getContext('2d'), {width, height} = canvas, half = width / 2;
  const shade = 'rgb(' + panel + ')';
  g.fillStyle = shade;
  g.fillRect(0, 0, width, height);
  // Keep props above the roof line and give the wheels more track in the foreground.
  const horizon = Math.round(art.height / 2);
  g.drawImage(art, 0, 0, art.width, horizon, half, 0, half, 277);
  g.drawImage(art, 0, horizon, art.width, art.height - horizon, half, 277, half, height - 277);
  // Keep the left half flat where the live text goes. Feather the join, including the track under the car.
  const fade = g.createLinearGradient(half, 0, half + 213, 0);
  fade.addColorStop(0, shade);
  fade.addColorStop(.18, 'rgba(' + panel + ',.92)');
  fade.addColorStop(.56, 'rgba(' + panel + ',.38)');
  fade.addColorStop(1, 'rgba(' + panel + ',0)');
  g.fillStyle = fade;
  g.fillRect(half, 0, 213, height);
  // All cars have the same wheelbase. A soft contact shadow grounds the shared set of transparent sheets.
  g.save();
  g.beginPath(); g.rect(half, 0, half, height); g.clip();
  g.filter = 'blur(14px)';
  g.fillStyle = 'rgba(6,12,28,.61)';
  g.fill(new Path2D('M635 493Q659 449 887 384L1117 447L1103 493L905 580Q715 557 635 493Z'));
  g.filter = 'blur(5px)';
  g.fillStyle = 'rgba(3,6,17,.72)';
  g.fill(new Path2D('M693 483L883 402L1107 470L1090 489L913 570L742 528Z'));
  for (const [x, y] of [[916, 572], [1087, 488]]) {
    g.beginPath(); g.ellipse(x, y, 49, 11, .22, 0, 2 * Math.PI); g.fill();
  }
  g.restore();
  g.drawImage(brand, 60, 54, 392, 80);
  g.fillStyle = '#ff4428';
  g.save(); g.translate(60, 550); g.transform(1, 0, -.22, 1, 0, 0);
  for (let row = 0; row < 3; row++) for (let col = row % 2; col < 4; col += 2) g.fillRect(col * 9, row * 9 - 27, 9, 9);
  g.restore();
  g.fillStyle = '#e1e6ef';
  g.font = '600 30px "Segoe UI", sans-serif';
  g.fillText('Daily  /  ' + room, 116, 547);
}
