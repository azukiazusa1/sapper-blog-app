/**
 * 紙の右下の角をつまんでめくる（ポーカーの絞りのような）見た目を作る。
 *
 * 右下の角 C を点 P まで引くと、紙は C と P の垂直二等分線で折れる。
 * 折れた側は、表の紙からは切り取られ（下の机が見える）、裏面がその線で折り返されて表の上に重なる。
 * 裏面は「紙を左右に裏返したときの見た目」で描かれているので、左右反転してから折り目で反転させる。
 */
export interface Point {
  x: number;
  y: number;
}

/** 長方形 0..w × 0..h のうち、a x + b y + c >= 0 の側だけを残す多角形 */
const halfPlane = (w: number, h: number, a: number, b: number, c: number) => {
  const corners: [number, number][] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const kept: [number, number][] = [];
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];
    const fp = a * p[0] + b * p[1] + c;
    const fq = a * q[0] + b * q[1] + c;
    if (fp >= 0) kept.push(p);
    if (fp >= 0 !== fq >= 0) {
      const t = fp / (fp - fq);
      kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  if (kept.length === 0) return "polygon(0 0, 0 0, 0 0)";
  return `polygon(${kept.map(([x, y]) => `${x}px ${y}px`).join(", ")})`;
};

export class Peel {
  readonly width: number;
  readonly height: number;
  private readonly layer: HTMLElement;
  private readonly flap: HTMLElement;

  /**
   * @param host 紙を包む要素。折り返しの層をこの中に重ねる
   * @param visible いま見えている面。折れた側を切り取る
   * @param hidden 裏側の面。複製して折り返しに描く
   */
  constructor(
    host: HTMLElement,
    private readonly visible: HTMLElement,
    hidden: HTMLElement,
  ) {
    this.width = visible.offsetWidth;
    this.height = visible.offsetHeight;

    this.layer = document.createElement("div");
    this.layer.setAttribute("aria-hidden", "true");
    Object.assign(this.layer.style, {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      zIndex: "2",
      // 折り返した紙が表の紙に落とす影
      filter: "drop-shadow(-3px 5px 6px rgb(40 30 20 / 0.35))",
    });

    this.flap = document.createElement("div");
    Object.assign(this.flap.style, {
      position: "absolute",
      left: "0",
      top: "0",
      width: `${this.width}px`,
      height: `${this.height}px`,
      transformOrigin: "0 0",
    });

    const copy = hidden.cloneNode(true) as HTMLElement;
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    copy.inert = true;
    Object.assign(copy.style, {
      position: "absolute",
      inset: "0",
      margin: "0",
      transform: "none",
      backfaceVisibility: "visible",
      boxShadow: "none",
      clipPath: "none",
    });
    this.flap.append(copy);
    this.layer.append(this.flap);
    host.append(this.layer);
  }

  /** 角を置いたときの位置。折れた角の大きさ size のとき */
  rest(size: number): Point {
    return { x: this.width - size, y: this.height - size };
  }

  /** めくれた量。0 は平ら、1 は対角まで */
  progress(point: Point) {
    return (
      Math.hypot(this.width - point.x, this.height - point.y) /
      Math.hypot(this.width, this.height)
    );
  }

  /**
   * 角を point まで引いたときの、折り目の法線 n（角の側を向く）と折り目の位置。
   * 角がほとんど動いていなければ null
   */
  private fold(point: Point) {
    const dx = this.width - point.x;
    const dy = this.height - point.y;
    const length = Math.hypot(dx, dy);
    if (length < 1) return null;
    const nx = dx / length;
    const ny = dy / length;
    const mx = (this.width + point.x) / 2;
    const my = (this.height + point.y) / 2;
    return { nx, ny, mx, my, mn: mx * nx + my * ny };
  }

  /**
   * 角を point まで引いたとき、裏面を描く行列 matrix(a, b, c, d, e, f)。
   * 裏面の点 Z は紙の点 (w - Z.x, Z.y) にあたり、それを折り目で反転させた位置に描く。
   * 反転を二度するので、回転と平行移動だけになる
   */
  matrix(point: Point) {
    const fold = this.fold(point);
    if (!fold) return null;
    const { nx, ny, mn } = fold;
    const w = this.width;
    return {
      a: -(1 - 2 * nx * nx),
      b: 2 * nx * ny,
      c: -2 * nx * ny,
      d: 1 - 2 * ny * ny,
      e: w * (1 - 2 * nx * nx) + 2 * mn * nx,
      f: -2 * w * nx * ny + 2 * mn * ny,
    };
  }

  /**
   * point から同じ向きへ角を送り続け、紙がすっかり裏返る位置。
   * 折り目が紙のいちばん遠い隅を越えるところまで送る
   */
  turnedOver(point: Point): Point {
    const w = this.width;
    const h = this.height;
    let ux = point.x - w;
    let uy = point.y - h;
    const length = Math.hypot(ux, uy);
    // 角が動いていなければ、対角の向きへ送る
    if (length < 1) {
      ux = -w;
      uy = -h;
    }
    const norm = Math.hypot(ux, uy);
    ux /= norm;
    uy /= norm;
    const far = Math.max(
      ...[
        [0, 0],
        [w, 0],
        [0, h],
      ].map(([x, y]) => (x - w) * ux + (y - h) * uy),
    );
    const distance = 2 * far + 4;
    return { x: w + ux * distance, y: h + uy * distance };
  }

  draw(point: Point) {
    const w = this.width;
    const h = this.height;
    const fold = this.fold(point);
    const m = this.matrix(point);
    if (!fold || !m) {
      this.flap.style.visibility = "hidden";
      this.visible.style.clipPath = "";
      return;
    }
    this.flap.style.visibility = "";
    const { nx, ny, mx, my, mn } = fold;

    // 表の紙は折り目より手前だけ残す
    this.visible.style.clipPath = halfPlane(w, h, -nx, -ny, mn);

    this.flap.style.transform = `matrix(${m.a}, ${m.b}, ${m.c}, ${m.d}, ${m.e}, ${m.f})`;
    // 裏面のうち、折れた側にあたる部分だけを見せる
    this.flap.style.clipPath = halfPlane(
      w,
      h,
      -nx,
      ny,
      (w - mx) * nx - my * ny,
    );
  }

  destroy() {
    this.layer.remove();
    this.visible.style.clipPath = "";
  }
}
