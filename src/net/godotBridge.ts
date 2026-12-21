// Godot 웹판의 「친구와 함께」(인터넷, 2인)용 방 찾기 다리: window.LastgiftNet.
// Godot(scripts/autoload/net.gd)이 JavaScriptBridge로 부르고, 결과는 사건 줄(poll)로 돌려준다.
//   - 처음 소개(시그널링)만 여기서 한다. 웹판과 같은 Firebase 방(net/signaling, lastgiftRooms/{코드})을 쓴다.
//   - 게임 데이터는 Godot에 든 WebRTC(WebRTCMultiplayerPeer)로 기기끼리 직접 주고받는다.
//   - 주소에 ?sig=local 을 붙이면 Firebase 대신 같은 브라우저의 다른 탭끼리(BroadcastChannel) 소개한다(시험용).
//     ?emu 를 붙이면 내 컴퓨터의 Firebase 에뮬레이터에 붙는다.
// 빌드: npx vite build -c vite.godot-bridge.config.ts → dist-bridge/lastgift-net.js (Godot 내보내기 옆에 둔다)
import { FirebaseSignaling, isRoomCode, normalizeRoomCode, newRoomCode, RoomError, type MemberInfo, type SignalKind, type SignalMsg } from './signaling';

type Ev = Record<string, unknown>;

interface Sig {
  readonly uid: string;
  createRoom(): Promise<string>;
  joinRoom(code: string, name: string): Promise<string>;
  onMember(fn: (uid: string, info: MemberInfo) => void): void;
  onSignal(fn: (m: SignalMsg) => void): void;
  send(to: string, kind: SignalKind, link: string, data: string): Promise<void>;
  close(): void;
}

/** 같은 브라우저 탭끼리만 소개한다(시험용). 방장 탭이 방 코드를 들고 참가 탭의 인사에 답한다 */
class LocalSignaling implements Sig {
  readonly uid = 'u' + Math.random().toString(36).slice(2, 10);
  private ch = new BroadcastChannel('lastgift-godot-sig');
  private room = '';
  private hosting = false;
  private memberFns: ((uid: string, info: MemberInfo) => void)[] = [];
  private signalFns: ((m: SignalMsg) => void)[] = [];
  private waitHost: ((host: string) => void) | null = null;

  constructor() {
    this.ch.onmessage = (e: MessageEvent) => {
      const m = e.data as Ev;
      if (m['room'] !== this.room) return;
      if (m['t'] === 'hello' && this.hosting) {
        this.ch.postMessage({ t: 'meta', room: this.room, host: this.uid, to: m['from'] });
        for (const fn of this.memberFns) fn(String(m['from']), { name: String(m['name']), at: Date.now() });
      } else if (m['t'] === 'meta' && m['to'] === this.uid && this.waitHost) {
        this.waitHost(String(m['host']));
        this.waitHost = null;
      } else if (m['t'] === 'signal' && m['to'] === this.uid) {
        for (const fn of this.signalFns) fn(m['msg'] as SignalMsg);
      }
    };
  }

  async createRoom(): Promise<string> {
    this.room = newRoomCode();
    this.hosting = true;
    return this.room;
  }

  joinRoom(code: string, name: string): Promise<string> {
    this.room = code;
    this.hosting = false;
    return new Promise((resolve, reject) => {
      this.waitHost = resolve;
      this.ch.postMessage({ t: 'hello', room: code, from: this.uid, name });
      setTimeout(() => {
        if (this.waitHost === resolve) {
          this.waitHost = null;
          reject(new RoomError('notFound'));
        }
      }, 2000);
    });
  }

  onMember(fn: (uid: string, info: MemberInfo) => void): void {
    this.memberFns.push(fn);
  }

  onSignal(fn: (m: SignalMsg) => void): void {
    this.signalFns.push(fn);
  }

  async send(to: string, kind: SignalKind, link: string, data: string): Promise<void> {
    this.ch.postMessage({ t: 'signal', room: this.room, to, msg: { from: this.uid, kind, link, data } });
  }

  close(): void {
    this.memberFns = [];
    this.signalFns = [];
    this.hosting = false;
    this.room = '';
  }
}

const params = new URLSearchParams(location.search);
const queue: Ev[] = [];
let sigP: Promise<Sig> | null = null;
/** 지금 방(방장·참가). 나가면 바뀌어 늦게 끝난 일이 새 방을 건드리지 않게 한다 */
let turn = 0;

function ensure(): Promise<Sig> {
  if (!sigP) {
    sigP = params.get('sig') === 'local' ? Promise.resolve(new LocalSignaling()) : FirebaseSignaling.connect(params.has('emu'));
    // 실패하면 다음에 다시 시도한다
    sigP.catch(() => (sigP = null));
  }
  return sigP;
}

function fail(e: unknown): void {
  queue.push({ t: 'error', code: e instanceof RoomError ? e.code : 'unavailable' });
}

const api = {
  /** 방을 만든다 → {t:'room', code} 그다음 참가자가 오면 {t:'member', uid}, 신호는 {t:'signal', …} */
  host(): void {
    const my = ++turn;
    ensure()
      .then(async (s) => {
        s.close();
        const code = await s.createRoom();
        if (my !== turn) return;
        s.onMember((uid) => {
          if (my === turn) queue.push({ t: 'member', uid });
        });
        s.onSignal((m) => {
          if (my === turn) queue.push({ t: 'signal', from: m.from, kind: m.kind, link: m.link, data: m.data });
        });
        queue.push({ t: 'room', code });
      })
      .catch((e) => my === turn && fail(e));
  },

  /** 코드로 방에 들어간다 → {t:'joined', host} 그다음 방장 신호 {t:'signal', …} */
  join(raw: string): void {
    const my = ++turn;
    const code = normalizeRoomCode(String(raw));
    if (!isRoomCode(code)) {
      queue.push({ t: 'error', code: 'badCode' });
      return;
    }
    ensure()
      .then(async (s) => {
        s.close();
        const host = await s.joinRoom(code, '2P');
        if (my !== turn) return;
        s.onSignal((m) => {
          if (my === turn) queue.push({ t: 'signal', from: m.from, kind: m.kind, link: m.link, data: m.data });
        });
        queue.push({ t: 'joined', host, code });
      })
      .catch((e) => my === turn && fail(e));
  },

  send(to: string, kind: string, link: string, data: string): void {
    if (kind !== 'offer' && kind !== 'answer' && kind !== 'ice') return;
    const my = turn;
    ensure()
      .then((s) => s.send(String(to), kind, String(link), String(data)))
      .catch((e) => my === turn && fail(e));
  },

  leave(): void {
    turn++;
    queue.length = 0;
    if (sigP) void sigP.then((s) => s.close()).catch(() => undefined);
  },

  /** 쌓인 사건(JSON 배열 글자). 읽으면 비운다 */
  poll(): string {
    return JSON.stringify(queue.splice(0));
  },

  /** 터치 기기에서 코드를 받는다(브라우저 입력 창) */
  ask(text: string): string {
    return window.prompt(String(text)) ?? '';
  },
};

(window as unknown as { LastgiftNet: typeof api }).LastgiftNet = api;
