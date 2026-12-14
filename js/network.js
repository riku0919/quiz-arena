// マルチプレイ通信レイヤー
// - 'online' モード: PeerJS (WebRTC DataChannel) で別端末・別ブラウザとオンライン対戦
// - 'local' モード: BroadcastChannel API で同一ブラウザの別タブ間をオフライン対戦

const PEER_PREFIX = 'quizparty2026-';
const PEER_OPTIONS = {
  debug: 0,
  pingInterval: 5000,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
  },
};

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function generateClientId() {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}

/**
 * ホスト用ネットワークマネージャー
 */
export class HostNetwork {
  constructor(mode, roomCode, handlers) {
    this.mode = mode; // 'online' | 'local'
    this.roomCode = roomCode.toUpperCase();
    this.handlers = handlers; // { onReady, onClientMessage, onClientDisconnect, onError }
    this.peer = null;
    this.connections = new Map(); // clientId -> DataConnection
    this.channel = null;
    this.destroyed = false;
  }

  start() {
    if (this.mode === 'local') {
      this.startLocal();
    } else {
      this.startOnline();
    }
  }

  startLocal() {
    if (typeof BroadcastChannel === 'undefined') {
      this.handlers.onError('このブラウザはローカル通信（BroadcastChannel）に対応していません。');
      return;
    }
    this.channel = new BroadcastChannel(`quizparty-local-${this.roomCode}`);
    this.channel.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg.to !== 'host') return;
      if (msg.type === '__leave__') {
        this.handlers.onClientDisconnect(msg.from);
        return;
      }
      this.handlers.onClientMessage(msg.from, msg.payload);
    };
    setTimeout(() => {
      if (!this.destroyed) this.handlers.onReady(this.roomCode);
    }, 50);
  }

  startOnline() {
    if (typeof window.Peer === 'undefined') {
      this.handlers.onError(
        'オンライン通信ライブラリ（PeerJS）を読み込めませんでした。インターネット接続を確認するか、「ローカル対戦」モードをお試しください。'
      );
      return;
    }

    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    this.peer = new window.Peer(peerId, PEER_OPTIONS);

    this.peer.on('open', () => {
      if (!this.destroyed) {
        this.handlers.onReady(this.roomCode);
      }
    });

    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        // クライアントからの最初の join メッセージで clientId と紐づける
      });

      conn.on('data', (data) => {
        if (!data || !data.from) return;
        if (!this.connections.has(data.from)) {
          this.connections.set(data.from, conn);
          conn._clientId = data.from;
        }
        this.handlers.onClientMessage(data.from, data.payload);
      });

      conn.on('close', () => {
        if (conn._clientId) {
          this.connections.delete(conn._clientId);
          this.handlers.onClientDisconnect(conn._clientId);
        }
      });

      conn.on('error', () => {
        if (conn._clientId) {
          this.connections.delete(conn._clientId);
          this.handlers.onClientDisconnect(conn._clientId);
        }
      });
    });

    this.peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        this.handlers.onError('同じルームコードが既に使用されています。もう一度お試しください。');
      } else {
        this.handlers.onError(`通信エラーが発生しました (${err.type || err.message})。ローカル対戦モードも利用できます。`);
      }
    });
  }

  sendTo(clientId, payload) {
    if (this.destroyed) return;
    if (this.mode === 'local') {
      this.channel?.postMessage({ to: clientId, from: 'host', payload });
    } else {
      const conn = this.connections.get(clientId);
      if (conn && conn.open) {
        conn.send({ from: 'host', payload });
      }
    }
  }

  broadcast(payload) {
    if (this.destroyed) return;
    if (this.mode === 'local') {
      this.channel?.postMessage({ to: 'all', from: 'host', payload });
    } else {
      for (const conn of this.connections.values()) {
        if (conn.open) {
          conn.send({ from: 'host', payload });
        }
      }
    }
  }

  destroy() {
    this.destroyed = true;
    if (this.channel) {
      this.channel.postMessage({ to: 'all', from: 'host', payload: { type: 'HOST_CLOSED' } });
      this.channel.close();
      this.channel = null;
    }
    if (this.peer) {
      for (const conn of this.connections.values()) {
        try {
          conn.send({ from: 'host', payload: { type: 'HOST_CLOSED' } });
          conn.close();
        } catch {}
      }
      this.connections.clear();
      this.peer.destroy();
      this.peer = null;
    }
  }
}

/**
 * ゲスト（参加者）用ネットワークマネージャー
 */
export class ClientNetwork {
  constructor(mode, roomCode, clientId, handlers) {
    this.mode = mode;
    this.roomCode = roomCode.toUpperCase();
    this.clientId = clientId;
    this.handlers = handlers; // { onConnected, onMessage, onDisconnect, onError }
    this.peer = null;
    this.conn = null;
    this.channel = null;
    this.connected = false;
    this.destroyed = false;
    this.connectTimer = null;
  }

  connect() {
    if (this.mode === 'local') {
      this.connectLocal();
    } else {
      this.connectOnline();
    }
  }

  connectLocal() {
    if (typeof BroadcastChannel === 'undefined') {
      this.handlers.onError('このブラウザはローカル通信（BroadcastChannel）に対応していません。');
      return;
    }
    this.channel = new BroadcastChannel(`quizparty-local-${this.roomCode}`);
    this.channel.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg.from !== 'host') return;
      if (msg.to !== 'all' && msg.to !== this.clientId) return;

      if (!this.connected) {
        this.connected = true;
        clearTimeout(this.connectTimer);
      }
      if (msg.payload?.type === 'HOST_CLOSED') {
        this.handlers.onDisconnect('ホストがルームを閉じました。');
        return;
      }
      this.handlers.onMessage(msg.payload);
    };

    this.connectTimer = setTimeout(() => {
      if (!this.connected && !this.destroyed) {
        this.handlers.onError('ルームが見つかりません。ルームコードと通信モード（ローカル/オンライン）を確認してください。');
      }
    }, 3000);

    // 接続完了として即座にハンドシェイク（JOIN送信）を促す
    setTimeout(() => {
      if (!this.destroyed) this.handlers.onConnected();
    }, 50);
  }

  connectOnline() {
    if (typeof window.Peer === 'undefined') {
      this.handlers.onError(
        'オンライン通信ライブラリ（PeerJS）を読み込めませんでした。インターネット接続を確認してください。'
      );
      return;
    }

    this.peer = new window.Peer(PEER_OPTIONS);

    this.connectTimer = setTimeout(() => {
      if (!this.connected && !this.destroyed) {
        this.handlers.onError('ホストへの接続がタイムアウトしました。ルームコードを確認してください。');
      }
    }, 10000);

    this.peer.on('open', () => {
      if (this.destroyed) return;
      const hostPeerId = `${PEER_PREFIX}${this.roomCode}`;
      this.conn = this.peer.connect(hostPeerId, { reliable: true });

      this.conn.on('open', () => {
        this.connected = true;
        clearTimeout(this.connectTimer);
        this.handlers.onConnected();
      });

      this.conn.on('data', (data) => {
        if (!data || !data.payload) return;
        if (data.payload.type === 'HOST_CLOSED') {
          this.handlers.onDisconnect('ホストがルームを閉じました。');
          return;
        }
        this.handlers.onMessage(data.payload);
      });

      this.conn.on('close', () => {
        if (!this.destroyed) {
          this.handlers.onDisconnect('ホストとの接続が切断されました。');
        }
      });

      this.conn.on('error', () => {
        if (!this.destroyed) {
          this.handlers.onError('接続エラーが発生しました。');
        }
      });
    });

    this.peer.on('error', (err) => {
      clearTimeout(this.connectTimer);
      if (err.type === 'peer-unavailable') {
        this.handlers.onError('指定されたルームコードの部屋が見つかりません。');
      } else {
        this.handlers.onError(`接続に失敗しました (${err.type || err.message})`);
      }
    });
  }

  send(payload) {
    if (this.destroyed) return;
    if (this.mode === 'local') {
      this.channel?.postMessage({ to: 'host', from: this.clientId, payload });
    } else if (this.conn && this.conn.open) {
      this.conn.send({ from: this.clientId, payload });
    }
  }

  destroy() {
    this.destroyed = true;
    clearTimeout(this.connectTimer);
    if (this.channel) {
      this.channel.postMessage({ to: 'host', from: this.clientId, type: '__leave__' });
      this.channel.close();
      this.channel = null;
    }
    if (this.conn) {
      try {
        this.conn.close();
      } catch {}
      this.conn = null;
    }
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
  }
}
