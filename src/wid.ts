type BioGlobal = typeof global & {
  __bioHrAvg30?: number;
};

const WIDGET_WIDTH = 50;

function drawHeart(x: number, y: number, active: boolean): void {
  g.setColor(active ? "#f00" : "#888");
  g.fillPoly([
    x + 3, y + 6,
    x, y + 3,
    x, y + 1,
    x + 1, y,
    x + 2, y,
    x + 3, y + 1,
    x + 4, y,
    x + 5, y,
    x + 6, y + 1,
    x + 6, y + 3,
  ]);
}

function draw(this: Widget): void {
  const x = this.x || 0;
  const y = this.y || 0;
  const width = this.width || WIDGET_WIDTH;
  const avg = (global as BioGlobal).__bioHrAvg30;

  g.reset();
  g.clearRect(x, y, x + width - 1, y + 23);

  drawHeart(x + 2, y + 9, avg !== undefined);

  g.setColor(g.theme.fg);
  g.setFont("6x8", 2);
  g.setFontAlign(-1, 0);
  g.drawString(avg !== undefined ? `${avg}` : "--", x + 12, y + 12);
}

function redraw(): void {
  const w = WIDGETS["bio"];
  if (w && Bangle.isLCDOn()) {
    w.draw(w);
  }
}

WIDGETS["bio"] = {
  area: "tl",
  width: WIDGET_WIDTH,
  draw,
};

Bangle.on("bio:hr30" as "HRM", redraw);
(Bangle as typeof Bangle & { on: (e: string, cb: (on: boolean) => void) => void }).on(
  "lcdPower",
  (on: boolean) => {
    if (on) redraw();
  },
);
