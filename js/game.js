import {
  CATEGORIES,
  ALL_DIFFICULTY_IDS,
  getSubcategories,
  getQuestionsByFilter,
  loadCustomQuestions,
  saveCustomQuestions,
  isValidQuestion,
  normalizeDifficulty,
  normalizeDifficultyList,
  prepareQuizDeck,
  getCategoryLabel,
  getDifficultyMeta,
} from './questions.js';
import { HostNetwork, ClientNetwork, generateRoomCode, generateClientId } from './network.js';
import { sound } from './sound.js';

const AVATARS = ['🦊', '🐱', '🐶', '🐼', '🦁', '🐸', '🐙', '🦄', '🤖', '👾', '🦉', '🐲'];
const CHOICE_SHAPES = ['▲', '◆', '●', '■'];
const BOT_NAMES = ['クイズ王ロボ', 'はや押しAI', 'ひらめきBot', '雑学マスター', '電光石火Bot'];

// アプリケーション全体の状態
const state = {
  myId: generateClientId(),
  myName: localStorage.getItem('quiz_party_name') || '',
  myAvatar: localStorage.getItem('quiz_party_avatar') || AVATARS[0],
  mode: 'online', // 'online' | 'local'
  createGameMode: 'all_answer', // 'all_answer' | 'buzzer'
  createDifficulties: [...ALL_DIFFICULTY_IDS], // ホーム画面で選択中の難易度配列
  role: null, // 'host' | 'client' | null
  roomCode: null,
  network: null,

  // 同期されるゲーム状態
  phase: 'HOME', // HOME | LOBBY | COUNTDOWN | QUESTION | REVEAL | LEADERBOARD | RESULTS
  settings: {
    gameMode: 'all_answer',
    category: 'all',
    subCategory: 'all',
    difficulties: [...ALL_DIFFICULTY_IDS],
    count: '10',
    timeLimit: 15,
  },
  players: [], // { id, name, avatar, isHost, isBot, score, streak, lastDelta, answered }
  questionIndex: 0,
  totalQuestions: 0,
  currentQuestion: null, // { category, difficulty, gameMode, question, choices, timeLimit, startedAt }
  mySelectedChoice: null,
  lastReveal: null,

  // ホスト専用管理データ
  hostDeck: [],
  hostAnswers: new Map(), // playerId -> { choiceIndex, elapsedMs }
  hostQuestionStartedAt: 0,
  hostTimerId: null,
  hostBotTimers: [],

  // 早押しモード専用管理データ
  buzzer: {
    activePlayerId: null,
    lockedOutIds: [],
    shownChars: 0,
    totalChars: 0,
    charIntervalMs: 85,
    typeIntervalId: null,
    hostReadDoneTimer: null,
    hostAnswerTimer: null,
  },

  // クライアント側タイマー表示
  uiTimerInterval: null,
  lastTickSecond: null,
};

// DOM参照
const $ = (id) => document.getElementById(id);

const views = {
  HOME: $('view-home'),
  LOBBY: $('view-lobby'),
  COUNTDOWN: $('view-countdown'),
  QUESTION: $('view-question'),
  REVEAL: $('view-question'),
  LEADERBOARD: $('view-leaderboard'),
  RESULTS: $('view-results'),
};

// 初期化
function init() {
  renderAvatarPicker();
  populateCategorySelect();
  renderDifficultyChips('create-difficulty-picker', state.createDifficulties);
  renderDifficultyChips('lobby-difficulty-picker', state.settings.difficulties);
  $('input-nickname').value = state.myName;
  bindEvents();
  parseInviteUrl();
  renderEditorList();
  updateAvailableQuestionCount();
}

function renderAvatarPicker() {
  const container = $('avatar-picker');
  container.innerHTML = '';
  AVATARS.forEach((emoji) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'avatar-btn' + (emoji === state.myAvatar ? ' selected' : '');
    btn.textContent = emoji;
    btn.addEventListener('click', () => {
      sound.click();
      state.myAvatar = emoji;
      localStorage.setItem('quiz_party_avatar', emoji);
      container.querySelectorAll('.avatar-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
    container.appendChild(btn);
  });
}

function populateCategorySelect() {
  const select = $('setting-category');
  select.innerHTML = '';
  CATEGORIES.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = `${cat.icon} ${cat.label}`;
    select.appendChild(opt);
  });
}

function toggleDifficultySelection(currentList, clickedDiff) {
  const normalized = normalizeDifficultyList(currentList);
  if (clickedDiff === 'all') {
    return [...ALL_DIFFICULTY_IDS];
  }
  const has = normalized.includes(clickedDiff);
  if (has) {
    if (normalized.length <= 1) {
      toast('最低1つの難易度を選択してください。', 'error');
      return normalized;
    }
    return normalized.filter((d) => d !== clickedDiff);
  }
  return ALL_DIFFICULTY_IDS.filter((d) => normalized.includes(d) || d === clickedDiff);
}

function renderDifficultyChips(containerId, selectedList) {
  const selected = normalizeDifficultyList(selectedList);
  const isAll = selected.length === ALL_DIFFICULTY_IDS.length;
  document.querySelectorAll(`#${containerId} .diff-chip`).forEach((btn) => {
    const diff = btn.dataset.diff;
    if (diff === 'all') {
      btn.classList.toggle('active', isAll);
    } else {
      btn.classList.toggle('active', selected.includes(diff));
    }
  });
}

function populateSubcategorySelect(categoryId, selectedSub = 'all') {
  const group = $('setting-subcategory-group');
  const select = $('setting-subcategory');
  const subs = getSubcategories(categoryId);
  if (!subs || subs.length === 0) {
    group.classList.add('hidden');
    select.innerHTML = '<option value="all">すべて</option>';
    select.value = 'all';
    return;
  }

  const diffs = normalizeDifficultyList(state.settings.difficulties);
  group.classList.remove('hidden');
  select.innerHTML = '';

  const allCount = getQuestionsByFilter(categoryId, diffs, 'all').length;
  const optAll = document.createElement('option');
  optAll.value = 'all';
  optAll.textContent = `🎯 すべての分野 (${allCount}問)`;
  select.appendChild(optAll);

  subs.forEach((s) => {
    const cnt = getQuestionsByFilter(categoryId, diffs, s.id).length;
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `${s.icon} ${s.label} (${cnt}問)`;
    select.appendChild(opt);
  });

  const valid = selectedSub === 'all' || subs.some((s) => s.id === selectedSub);
  select.value = valid ? selectedSub : 'all';
}

function updateAvailableQuestionCount() {
  const cat = $('setting-category').value || 'all';
  const sub = $('setting-subcategory')?.value || 'all';
  const diffs = normalizeDifficultyList(state.settings.difficulties);
  const count = getQuestionsByFilter(cat, diffs, sub).length;
  $('setting-question-avail').textContent = `この条件の登録問題数: ${count}問`;

  const createCount = getQuestionsByFilter('all', state.createDifficulties, 'all').length;
  const createAvailEl = $('create-question-avail');
  if (createAvailEl) {
    createAvailEl.textContent = `出題候補: ${createCount}問（ロビーでジャンル変更もOK）`;
  }
}

function parseInviteUrl() {
  const params = new URLSearchParams(window.location.search);
  const room = params.get('room');
  const mode = params.get('mode');
  if (mode === 'local' || mode === 'online') {
    setMode(mode);
  }
  if (room) {
    $('input-room-code').value = room.toUpperCase().slice(0, 4);
    toast(`招待コード「${room.toUpperCase().slice(0, 4)}」が入力されました！「参加する」を押してください。`, 'success');
  }
}

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

function bindEvents() {
  // モード切替
  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      setMode(btn.dataset.mode);
    });
  });

  // ルーム作成時の出題形式選択チップ
  document.querySelectorAll('#create-gamemode-picker .diff-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      state.createGameMode = btn.dataset.gamemode || 'all_answer';
      document.querySelectorAll('#create-gamemode-picker .diff-chip').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  // ルーム作成時の難易度選択チップ（複数選択）
  document.querySelectorAll('#create-difficulty-picker .diff-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      state.createDifficulties = toggleDifficultySelection(state.createDifficulties, btn.dataset.diff);
      renderDifficultyChips('create-difficulty-picker', state.createDifficulties);
      updateAvailableQuestionCount();
    });
  });

  // ロビーの難易度選択チップ（複数選択・ホストのみ）
  document.querySelectorAll('#lobby-difficulty-picker .diff-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.role !== 'host') return;
      sound.click();
      const nextDiffs = toggleDifficultySelection(state.settings.difficulties, btn.dataset.diff);
      state.settings = {
        ...state.settings,
        difficulties: nextDiffs,
      };
      renderDifficultyChips('lobby-difficulty-picker', nextDiffs);
      populateSubcategorySelect($('setting-category').value, $('setting-subcategory').value || 'all');
      updateAvailableQuestionCount();
      broadcastLobbyState();
    });
  });

  // ブランドロゴ（ホーム）
  $('brand-logo').addEventListener('click', () => {
    if (state.role && !confirm('現在のルームから退出してホームに戻りますか？')) return;
    leaveRoom();
  });

  // ミュート切替
  $('btn-mute').addEventListener('click', () => {
    const muted = sound.toggleMute();
    $('btn-mute').textContent = muted ? '🔇' : '🔊';
  });

  // ルーム作成
  $('btn-create-room').addEventListener('click', () => {
    sound.click();
    createRoom();
  });

  // ルーム参加
  $('btn-join-room').addEventListener('click', () => {
    sound.click();
    joinRoom();
  });

  $('input-room-code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinRoom();
  });

  // ロビー操作
  $('btn-leave-room').addEventListener('click', () => {
    sound.click();
    leaveRoom();
  });

  $('btn-copy-code').addEventListener('click', () => {
    copyText(state.roomCode, 'ルームコードをコピーしました！');
  });

  $('btn-copy-link').addEventListener('click', () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', state.roomCode);
    url.searchParams.set('mode', state.mode);
    copyText(url.toString(), '招待URLをコピーしました！友達に送ってね');
  });

  $('btn-add-bot').addEventListener('click', () => {
    sound.click();
    addBotPlayer();
  });

  // 設定変更（ホストのみ）
  ['setting-game-mode', 'setting-category', 'setting-subcategory', 'setting-count', 'setting-time'].forEach((id) => {
    $(id).addEventListener('change', () => {
      if (state.role !== 'host') return;
      const cat = $('setting-category').value;
      if (id === 'setting-category') {
        populateSubcategorySelect(cat, 'all');
      }
      state.settings = {
        gameMode: $('setting-game-mode').value,
        category: cat,
        subCategory: $('setting-subcategory').value || 'all',
        difficulties: normalizeDifficultyList(state.settings.difficulties),
        count: $('setting-count').value,
        timeLimit: Number($('setting-time').value),
      };
      updateAvailableQuestionCount();
      broadcastLobbyState();
    });
  });

  // 早押しボタン
  $('btn-buzz').addEventListener('click', () => {
    triggerMyBuzz();
  });

  // ゲーム開始
  $('btn-start-game').addEventListener('click', () => {
    sound.click();
    hostStartGame();
  });

  // 正解発表 → 次へ
  $('btn-next-step').addEventListener('click', () => {
    sound.click();
    if (state.role === 'host') hostProceedFromReveal();
  });

  // 中間ランキング → 次の問題へ
  $('btn-next-question').addEventListener('click', () => {
    sound.click();
    if (state.role === 'host') hostNextQuestion();
  });

  // 最終結果アクション
  $('btn-play-again').addEventListener('click', () => {
    sound.click();
    if (state.role === 'host') hostStartGame();
  });

  $('btn-back-lobby').addEventListener('click', () => {
    sound.click();
    if (state.role === 'host') hostReturnToLobby();
  });

  $('btn-results-leave').addEventListener('click', () => {
    sound.click();
    leaveRoom();
  });

  // キーボード操作（早押し: Space/Enter、4択回答: 1〜4）
  window.addEventListener('keydown', (e) => {
    if (state.phase !== 'QUESTION') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    if (state.currentQuestion?.gameMode === 'buzzer') {
      if ((e.code === 'Space' || e.key === 'Enter') && state.buzzer.activePlayerId === null) {
        e.preventDefault();
        triggerMyBuzz();
        return;
      }
      if (state.buzzer.activePlayerId === state.myId && state.mySelectedChoice === null) {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx !== -1) submitMyAnswer(idx);
      }
      return;
    }

    if (state.mySelectedChoice !== null) return;
    const idx = ['1', '2', '3', '4'].indexOf(e.key);
    if (idx !== -1) {
      submitMyAnswer(idx);
    }
  });

  // ページ離脱時のクリーンアップ
  window.addEventListener('beforeunload', () => {
    state.network?.destroy();
  });

  // 自作問題エディタ
  bindEditorEvents();
}

function getNicknameOrDefault() {
  const val = $('input-nickname').value.trim();
  const name = val || `プレイヤー${Math.floor(100 + Math.random() * 900)}`;
  state.myName = name;
  $('input-nickname').value = name;
  localStorage.setItem('quiz_party_name', name);
  return name;
}

// ==========================================
// ルーム作成・参加・退出
// ==========================================
function createRoom() {
  const name = getNicknameOrDefault();
  const code = generateRoomCode();

  state.role = 'host';
  state.roomCode = code;
  state.players = [
    {
      id: state.myId,
      name,
      avatar: state.myAvatar,
      isHost: true,
      isBot: false,
      score: 0,
      streak: 0,
      lastDelta: 0,
      answered: false,
    },
  ];
  $('setting-game-mode').value = state.createGameMode;
  state.settings = {
    gameMode: state.createGameMode,
    category: $('setting-category').value,
    subCategory: 'all',
    difficulties: [...state.createDifficulties],
    count: $('setting-count').value,
    timeLimit: Number($('setting-time').value),
  };
  renderDifficultyChips('lobby-difficulty-picker', state.settings.difficulties);
  populateSubcategorySelect($('setting-category').value, 'all');

  $('btn-create-room').disabled = true;
  $('btn-create-room').textContent = '作成中...';

  state.network = new HostNetwork(state.mode, code, {
    onReady: () => {
      $('btn-create-room').disabled = false;
      $('btn-create-room').textContent = 'ルームを作成';
      sound.join();
      showPhase('LOBBY');
      renderLobby();
      toast(`ルーム「${code}」を作成しました！`, 'success');
    },
    onClientMessage: (clientId, msg) => handleHostReceiveMessage(clientId, msg),
    onClientDisconnect: (clientId) => handleHostClientDisconnect(clientId),
    onError: (message) => {
      $('btn-create-room').disabled = false;
      $('btn-create-room').textContent = 'ルームを作成';
      toast(message, 'error');
      leaveRoom();
    },
  });

  state.network.start();
}

function joinRoom() {
  const code = $('input-room-code').value.trim().toUpperCase();
  if (code.length !== 4) {
    toast('4文字のルームコードを入力してください。', 'error');
    return;
  }

  const name = getNicknameOrDefault();
  state.role = 'client';
  state.roomCode = code;

  $('btn-join-room').disabled = true;
  $('btn-join-room').textContent = '接続中...';

  state.network = new ClientNetwork(state.mode, code, state.myId, {
    onConnected: () => {
      state.network.send({
        type: 'JOIN',
        player: {
          id: state.myId,
          name,
          avatar: state.myAvatar,
        },
      });
    },
    onMessage: (msg) => handleClientReceiveMessage(msg),
    onDisconnect: (reason) => {
      toast(reason, 'error');
      leaveRoom();
    },
    onError: (message) => {
      $('btn-join-room').disabled = false;
      $('btn-join-room').textContent = '参加する';
      toast(message, 'error');
      leaveRoom();
    },
  });

  state.network.connect();
}

function leaveRoom() {
  clearHostTimers();
  clearUiTimer();
  clearBuzzerTyping();
  stopConfetti();
  state.network?.destroy();
  state.network = null;
  state.role = null;
  state.roomCode = null;
  state.players = [];
  state.mySelectedChoice = null;
  $('btn-join-room').disabled = false;
  $('btn-join-room').textContent = '参加する';
  $('btn-create-room').disabled = false;
  $('btn-create-room').textContent = 'ルームを作成';
  showPhase('HOME');
}

// ==========================================
// ホスト側メッセージ処理＆ゲーム進行
// ==========================================
function handleHostReceiveMessage(clientId, msg) {
  if (!msg || !msg.type) return;

  if (msg.type === 'JOIN') {
    if (state.phase !== 'LOBBY') {
      state.network.sendTo(clientId, {
        type: 'JOIN_REJECTED',
        reason: 'すでにゲームが進行中です。次のラウンドをお待ちください。',
      });
      return;
    }

    const exists = state.players.find((p) => p.id === clientId);
    if (!exists) {
      state.players.push({
        id: clientId,
        name: String(msg.player?.name || 'ゲスト').slice(0, 14),
        avatar: msg.player?.avatar || '🙂',
        isHost: false,
        isBot: false,
        score: 0,
        streak: 0,
        lastDelta: 0,
        answered: false,
      });
      sound.join();
      toast(`${msg.player?.name || 'ゲスト'} が参加しました！`, 'success');
    }
    broadcastLobbyState();
  } else if (msg.type === 'ANSWER') {
    if (state.settings.gameMode === 'buzzer') {
      hostHandleBuzzerAnswer(clientId, msg.choiceIndex);
    } else {
      hostRecordAnswer(clientId, msg.choiceIndex);
    }
  } else if (msg.type === 'BUZZ') {
    hostHandleBuzz(clientId);
  }
}

function handleHostClientDisconnect(clientId) {
  const idx = state.players.findIndex((p) => p.id === clientId);
  if (idx === -1) return;
  const removed = state.players[idx];
  state.players.splice(idx, 1);
  toast(`${removed.name} が退出しました。`);

  if (state.phase === 'LOBBY') {
    broadcastLobbyState();
  } else if (state.phase === 'QUESTION') {
    broadcastAnsweredCount();
    checkAllAnswered();
  }
}

function addBotPlayer() {
  if (state.role !== 'host') return;
  if (state.players.length >= 12) {
    toast('参加者は最大12人までです。', 'error');
    return;
  }
  const botCount = state.players.filter((p) => p.isBot).length;
  const botName = BOT_NAMES[botCount % BOT_NAMES.length] + (botCount >= BOT_NAMES.length ? ` ${botCount + 1}` : '');
  const botAvatar = AVATARS[(botCount + 8) % AVATARS.length];
  state.players.push({
    id: 'bot_' + Math.random().toString(36).slice(2, 8),
    name: botName,
    avatar: botAvatar,
    isHost: false,
    isBot: true,
    score: 0,
    streak: 0,
    lastDelta: 0,
    answered: false,
  });
  sound.join();
  broadcastLobbyState();
}

function removeBotPlayer(botId) {
  if (state.role !== 'host') return;
  state.players = state.players.filter((p) => p.id !== botId);
  broadcastLobbyState();
}

function broadcastLobbyState() {
  const payload = {
    type: 'LOBBY_STATE',
    roomCode: state.roomCode,
    mode: state.mode,
    players: state.players,
    settings: state.settings,
  };
  state.network.broadcast(payload);
  renderLobby();
}

function hostStartGame() {
  if (state.role !== 'host') return;
  const deck = prepareQuizDeck(
    state.settings.category,
    normalizeDifficultyList(state.settings.difficulties),
    state.settings.count,
    state.settings.subCategory || 'all'
  );
  if (deck.length === 0) {
    toast('選択されたジャンル・難易度に問題がありません。条件を変更するか自作問題を追加してください。', 'error');
    return;
  }

  state.hostDeck = deck;
  state.questionIndex = 0;
  state.totalQuestions = deck.length;
  state.players.forEach((p) => {
    p.score = 0;
    p.streak = 0;
    p.lastDelta = 0;
    p.answered = false;
  });

  runCountdownAndStartQuestion();
}

function runCountdownAndStartQuestion() {
  clearHostTimers();
  const payload = {
    type: 'COUNTDOWN',
    questionNumber: state.questionIndex + 1,
    totalQuestions: state.totalQuestions,
  };
  state.network.broadcast(payload);
  applyCountdown(payload);

  state.hostTimerId = setTimeout(() => {
    hostSendQuestion();
  }, 3200);
}

function hostSendQuestion() {
  clearHostTimers();
  const q = state.hostDeck[state.questionIndex];
  state.hostAnswers.clear();
  state.players.forEach((p) => {
    p.answered = false;
    p.lastDelta = 0;
  });
  state.hostQuestionStartedAt = Date.now();

  const payload = {
    type: 'QUESTION',
    questionIndex: state.questionIndex,
    totalQuestions: state.totalQuestions,
    gameMode: state.settings.gameMode || 'all_answer',
    category: q.category,
    subCategory: q.subCategory || null,
    difficulty: q.difficulty,
    question: q.question,
    choices: q.choices,
    timeLimit: state.settings.timeLimit,
    totalPlayers: state.players.length,
  };

  if (payload.gameMode === 'buzzer') {
    state.buzzer.activePlayerId = null;
    state.buzzer.lockedOutIds = [];
    state.buzzer.shownChars = 0;
    state.buzzer.totalChars = q.question.length;

    state.network.broadcast(payload);
    applyQuestion(payload);
    hostStartBuzzerReadingPhase(0);
    return;
  }

  state.network.broadcast(payload);
  applyQuestion(payload);

  // CPUボットの回答を予約
  scheduleBotAnswers(q);

  // タイムアップタイマー
  state.hostTimerId = setTimeout(() => {
    hostRevealAnswer();
  }, state.settings.timeLimit * 1000 + 200);
}

function scheduleBotAnswers(q) {
  const timeLimitMs = state.settings.timeLimit * 1000;
  state.players
    .filter((p) => p.isBot)
    .forEach((bot) => {
      const delay = Math.floor(1400 + Math.random() * Math.max(2000, timeLimitMs * 0.65));
      const timer = setTimeout(() => {
        if (state.phase !== 'QUESTION') return;
        // 65%の確率で正解、それ以外はランダム不正解
        const isSmart = Math.random() < 0.65;
        let choice = q.answerIndex;
        if (!isSmart) {
          const wrongs = [0, 1, 2, 3].filter((i) => i !== q.answerIndex);
          choice = wrongs[Math.floor(Math.random() * wrongs.length)];
        }
        hostRecordAnswer(bot.id, choice);
      }, delay);
      state.hostBotTimers.push(timer);
    });
}

function hostRecordAnswer(playerId, choiceIndex) {
  if (state.phase !== 'QUESTION') return;
  if (state.hostAnswers.has(playerId)) return;
  if (choiceIndex < 0 || choiceIndex > 3) return;

  const elapsedMs = Date.now() - state.hostQuestionStartedAt;
  state.hostAnswers.set(playerId, { choiceIndex, elapsedMs });

  const player = state.players.find((p) => p.id === playerId);
  if (player) player.answered = true;

  broadcastAnsweredCount();
  checkAllAnswered();
}

function broadcastAnsweredCount() {
  const answeredCount = state.hostAnswers.size;
  const totalPlayers = state.players.length;
  const payload = { type: 'ANSWER_COUNT', answeredCount, totalPlayers };
  state.network.broadcast(payload);
  updateAnsweredCountUI(answeredCount, totalPlayers);
}

function checkAllAnswered() {
  if (state.hostAnswers.size >= state.players.length) {
    clearHostTimers();
    state.hostTimerId = setTimeout(() => {
      hostRevealAnswer();
    }, 450);
  }
}

function hostRevealAnswer() {
  if (state.phase !== 'QUESTION') return;
  clearHostTimers();

  const q = state.hostDeck[state.questionIndex];
  const timeLimitMs = state.settings.timeLimit * 1000;
  const distribution = [0, 0, 0, 0];
  const playerResults = {};

  state.players.forEach((p) => {
    const ans = state.hostAnswers.get(p.id);
    if (ans) {
      distribution[ans.choiceIndex]++;
      if (ans.choiceIndex === q.answerIndex) {
        const remainingRatio = Math.max(0, 1 - ans.elapsedMs / timeLimitMs);
        const basePoints = 500;
        const speedBonus = Math.round(remainingRatio * 500);
        p.streak += 1;
        const comboBonus = p.streak >= 2 ? Math.min(500, (p.streak - 1) * 100) : 0;
        const gained = basePoints + speedBonus + comboBonus;
        p.score += gained;
        p.lastDelta = gained;
        playerResults[p.id] = {
          correct: true,
          choiceIndex: ans.choiceIndex,
          gained,
          basePoints,
          speedBonus,
          comboBonus,
          streak: p.streak,
        };
      } else {
        p.streak = 0;
        p.lastDelta = 0;
        playerResults[p.id] = {
          correct: false,
          choiceIndex: ans.choiceIndex,
          gained: 0,
          streak: 0,
        };
      }
    } else {
      p.streak = 0;
      p.lastDelta = 0;
      playerResults[p.id] = {
        correct: false,
        choiceIndex: null,
        gained: 0,
        streak: 0,
      };
    }
  });

  const isLast = state.questionIndex + 1 >= state.totalQuestions;
  const payload = {
    type: 'REVEAL',
    answerIndex: q.answerIndex,
    explanation: q.explanation,
    distribution,
    playerResults,
    players: state.players,
    isLast,
  };

  state.network.broadcast(payload);
  applyReveal(payload);
}

function hostProceedFromReveal() {
  const isLast = state.questionIndex + 1 >= state.totalQuestions;
  if (isLast) {
    const payload = {
      type: 'RESULTS',
      players: sortedPlayers(),
    };
    state.network.broadcast(payload);
    applyResults(payload);
  } else {
    const payload = {
      type: 'LEADERBOARD',
      questionNumber: state.questionIndex + 1,
      totalQuestions: state.totalQuestions,
      players: sortedPlayers(),
    };
    state.network.broadcast(payload);
    applyLeaderboard(payload);
  }
}

function hostNextQuestion() {
  state.questionIndex += 1;
  hostSendQuestion();
}

function hostReturnToLobby() {
  clearHostTimers();
  stopConfetti();
  state.players.forEach((p) => {
    p.score = 0;
    p.streak = 0;
    p.lastDelta = 0;
    p.answered = false;
  });
  const payload = {
    type: 'BACK_TO_LOBBY',
    roomCode: state.roomCode,
    mode: state.mode,
    players: state.players,
    settings: state.settings,
  };
  state.network.broadcast(payload);
  showPhase('LOBBY');
  renderLobby();
}

function clearHostTimers() {
  if (state.hostTimerId) {
    clearTimeout(state.hostTimerId);
    state.hostTimerId = null;
  }
  if (state.buzzer.hostReadDoneTimer) {
    clearTimeout(state.buzzer.hostReadDoneTimer);
    state.buzzer.hostReadDoneTimer = null;
  }
  if (state.buzzer.hostAnswerTimer) {
    clearTimeout(state.buzzer.hostAnswerTimer);
    state.buzzer.hostAnswerTimer = null;
  }
  state.hostBotTimers.forEach((t) => clearTimeout(t));
  state.hostBotTimers = [];
}

// ==========================================
// 早押しクイズ専用：ホスト制御ロジック
// ==========================================
function hostStartBuzzerReadingPhase(fromChars) {
  clearHostTimers();
  const q = state.hostDeck[state.questionIndex];
  const remainChars = Math.max(0, q.question.length - fromChars);
  const readRemainMs = remainChars * state.buzzer.charIntervalMs;
  const postReadWaitMs = 8000; // 全文表示後8秒間誰も押さなければスルー

  // CPUボットの早押しを予約
  scheduleBotBuzzes(q, fromChars, readRemainMs);

  // スルー（時間切れ）タイマー
  state.buzzer.hostReadDoneTimer = setTimeout(() => {
    if (state.phase === 'QUESTION' && state.buzzer.activePlayerId === null) {
      hostFinishBuzzerQuestion(null, null);
    }
  }, readRemainMs + postReadWaitMs);
}

function scheduleBotBuzzes(q, fromChars, readRemainMs) {
  const eligibleBots = state.players.filter(
    (p) => p.isBot && !state.buzzer.lockedOutIds.includes(p.id)
  );
  eligibleBots.forEach((bot) => {
    const minDelay = Math.max(1100, Math.floor(readRemainMs * 0.45));
    const maxDelay = Math.max(minDelay + 1200, readRemainMs + 4200);
    const delay = Math.floor(minDelay + Math.random() * (maxDelay - minDelay));
    const t = setTimeout(() => {
      if (state.phase !== 'QUESTION' || state.buzzer.activePlayerId !== null) return;
      if (state.buzzer.lockedOutIds.includes(bot.id)) return;
      hostHandleBuzz(bot.id);
    }, delay);
    state.hostBotTimers.push(t);
  });
}

function hostHandleBuzz(playerId) {
  if (state.phase !== 'QUESTION' || state.settings.gameMode !== 'buzzer') return;
  if (state.buzzer.activePlayerId !== null) return;
  if (state.buzzer.lockedOutIds.includes(playerId)) return;

  const player = state.players.find((p) => p.id === playerId);
  if (!player) return;

  clearHostTimers();
  state.buzzer.activePlayerId = playerId;

  const answerTimeSec = 5;
  const payload = {
    type: 'BUZZ_CLAIMED',
    playerId,
    playerName: player.name,
    playerAvatar: player.avatar,
    shownChars: state.buzzer.shownChars,
    answerTimeSec,
  };
  state.network.broadcast(payload);
  applyBuzzClaimed(payload);

  // 回答者がCPUボットなら1.1〜2.3秒後に自動回答
  if (player.isBot) {
    const q = state.hostDeck[state.questionIndex];
    const botDelay = Math.floor(1100 + Math.random() * 1200);
    const t = setTimeout(() => {
      if (state.phase !== 'QUESTION' || state.buzzer.activePlayerId !== playerId) return;
      const isSmart = Math.random() < 0.7;
      let choice = q.answerIndex;
      if (!isSmart) {
        const wrongs = [0, 1, 2, 3].filter((i) => i !== q.answerIndex);
        choice = wrongs[Math.floor(Math.random() * wrongs.length)];
      }
      hostHandleBuzzerAnswer(playerId, choice);
    }, botDelay);
    state.hostBotTimers.push(t);
  }

  // 5秒以内に回答できなければお手つきタイムアウト
  state.buzzer.hostAnswerTimer = setTimeout(() => {
    if (state.phase === 'QUESTION' && state.buzzer.activePlayerId === playerId) {
      hostHandleBuzzerAnswer(playerId, null);
    }
  }, answerTimeSec * 1000 + 150);
}

function hostHandleBuzzerAnswer(playerId, choiceIndex) {
  if (state.phase !== 'QUESTION' || state.settings.gameMode !== 'buzzer') return;
  if (state.buzzer.activePlayerId !== playerId) return;

  clearHostTimers();
  const q = state.hostDeck[state.questionIndex];
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return;

  if (choiceIndex === q.answerIndex) {
    // 正解！残文字数割合に応じた早押しボーナス
    const unreadRatio = Math.max(
      0,
      1 - state.buzzer.shownChars / Math.max(1, q.question.length)
    );
    const basePoints = 600;
    const speedBonus = Math.round(unreadRatio * 600);
    player.streak += 1;
    const comboBonus = player.streak >= 2 ? Math.min(500, (player.streak - 1) * 100) : 0;
    const gained = basePoints + speedBonus + comboBonus;
    player.score += gained;
    player.lastDelta = gained;

    hostFinishBuzzerQuestion(player, {
      playerId: player.id,
      playerName: player.name,
      playerAvatar: player.avatar,
      correct: true,
      choiceIndex,
      gained,
      basePoints,
      speedBonus,
      comboBonus,
      streak: player.streak,
    });
    return;
  }

  // お手つき（誤答 or 時間切れ）
  const penalty = 200;
  player.score = Math.max(0, player.score - penalty);
  player.streak = 0;
  player.lastDelta = -penalty;
  state.buzzer.lockedOutIds.push(playerId);
  state.buzzer.activePlayerId = null;

  const remainingPlayers = state.players.filter(
    (p) => !state.buzzer.lockedOutIds.includes(p.id)
  );

  if (remainingPlayers.length === 0) {
    // 全員お手つき → 正解発表へ
    hostFinishBuzzerQuestion(null, null);
    return;
  }

  // 他のプレイヤーへリバウンド再開
  const wrongPayload = {
    type: 'BUZZ_WRONG',
    playerId,
    playerName: player.name,
    choiceIndex,
    penalty,
    lockedOutIds: [...state.buzzer.lockedOutIds],
    players: state.players,
    resumeFromChars: state.buzzer.shownChars,
  };
  state.network.broadcast(wrongPayload);
  applyBuzzWrong(wrongPayload);
  hostStartBuzzerReadingPhase(state.buzzer.shownChars);
}

function hostFinishBuzzerQuestion(winner, winnerRes) {
  clearHostTimers();
  const q = state.hostDeck[state.questionIndex];
  const distribution = [0, 0, 0, 0];
  const playerResults = {};

  state.players.forEach((p) => {
    if (winner && p.id === winner.id && winnerRes) {
      distribution[winnerRes.choiceIndex]++;
      playerResults[p.id] = winnerRes;
    } else {
      const wasLockedOut = state.buzzer.lockedOutIds.includes(p.id);
      if (!wasLockedOut) p.lastDelta = 0;
      playerResults[p.id] = {
        correct: false,
        choiceIndex: null,
        gained: wasLockedOut ? -200 : 0,
        lockedOut: wasLockedOut,
        streak: p.streak,
      };
    }
  });

  const isLast = state.questionIndex + 1 >= state.totalQuestions;
  const payload = {
    type: 'REVEAL',
    gameMode: 'buzzer',
    answerIndex: q.answerIndex,
    fullQuestion: q.question,
    explanation: q.explanation,
    distribution,
    playerResults,
    buzzerWinner: winnerRes,
    players: state.players,
    isLast,
  };
  state.network.broadcast(payload);
  applyReveal(payload);
}

function sortedPlayers() {
  return [...state.players].sort((a, b) => b.score - a.score);
}

// ==========================================
// クライアント側メッセージ受信
// ==========================================
function handleClientReceiveMessage(msg) {
  if (!msg || !msg.type) return;

  switch (msg.type) {
    case 'JOIN_REJECTED':
      toast(msg.reason || 'ルームに参加できませんでした。', 'error');
      leaveRoom();
      break;
    case 'LOBBY_STATE':
    case 'BACK_TO_LOBBY':
      stopConfetti();
      $('btn-join-room').disabled = false;
      $('btn-join-room').textContent = '参加する';
      state.players = msg.players;
      state.settings = msg.settings;
      if (state.phase !== 'LOBBY') {
        sound.join();
        showPhase('LOBBY');
      }
      renderLobby();
      break;
    case 'COUNTDOWN':
      applyCountdown(msg);
      break;
    case 'QUESTION':
      applyQuestion(msg);
      break;
    case 'ANSWER_COUNT':
      updateAnsweredCountUI(msg.answeredCount, msg.totalPlayers);
      break;
    case 'BUZZ_CLAIMED':
      applyBuzzClaimed(msg);
      break;
    case 'BUZZ_WRONG':
      applyBuzzWrong(msg);
      break;
    case 'REVEAL':
      applyReveal(msg);
      break;
    case 'LEADERBOARD':
      applyLeaderboard(msg);
      break;
    case 'RESULTS':
      applyResults(msg);
      break;
  }
}

// ==========================================
// 画面描画・共通フェーズ適用
// ==========================================
function showPhase(phase) {
  state.phase = phase;
  Object.values(views).forEach((v) => v.classList.remove('active'));
  views[phase]?.classList.add('active');

  // ホスト専用ボタンの表示切替
  document.querySelectorAll('.host-only').forEach((el) => {
    el.classList.toggle('hidden', state.role !== 'host');
  });
  document.querySelectorAll('.host-control').forEach((el) => {
    el.disabled = state.role !== 'host';
  });
}

function renderLobby() {
  $('lobby-room-code').textContent = state.roomCode || '----';
  $('lobby-mode-badge').textContent =
    state.mode === 'online' ? '🌐 オンライン対戦（別端末OK）' : '💻 ローカル対戦（同一ブラウザ）';
  $('lobby-player-count').textContent = String(state.players.length);

  // 設定の同期
  const syncedDiffs = normalizeDifficultyList(state.settings.difficulties ?? state.settings.difficulty);
  state.settings.difficulties = syncedDiffs;
  $('setting-game-mode').value = state.settings.gameMode || 'all_answer';
  $('setting-category').value = state.settings.category;
  renderDifficultyChips('lobby-difficulty-picker', syncedDiffs);
  populateSubcategorySelect(state.settings.category, state.settings.subCategory || 'all');
  $('setting-count').value = String(state.settings.count);
  $('setting-time').value = String(state.settings.timeLimit);
  updateAvailableQuestionCount();

  const list = $('lobby-player-list');
  list.innerHTML = '';
  state.players.forEach((p) => {
    const li = document.createElement('li');
    li.className = 'player-item';

    const left = document.createElement('div');
    left.className = 'player-item-left';
    left.innerHTML = `<span class="player-avatar">${escapeHtml(p.avatar)}</span><span>${escapeHtml(p.name)}</span>`;
    if (p.isHost) left.innerHTML += `<span class="tag tag-host">HOST</span>`;
    if (p.isBot) left.innerHTML += `<span class="tag tag-bot">CPU</span>`;
    if (p.id === state.myId) left.innerHTML += `<span class="tag tag-you">あなた</span>`;

    li.appendChild(left);

    if (state.role === 'host' && p.isBot) {
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'btn btn-ghost btn-xs';
      rm.textContent = '削除';
      rm.addEventListener('click', () => removeBotPlayer(p.id));
      li.appendChild(rm);
    }
    list.appendChild(li);
  });

  $('lobby-hint').textContent =
    state.role === 'host'
      ? 'みんなが揃ったら「ゲームスタート！」を押してください。（1人＋CPUでも遊べます）'
      : 'ホストがゲームを開始するのを待っています...';
}

function applyCountdown(msg) {
  clearUiTimer();
  stopConfetti();
  showPhase('COUNTDOWN');
  $('countdown-label').textContent = `全 ${msg.totalQuestions} 問の早押しバトル！`;

  const numEl = $('countdown-number');
  const seq = ['3', '2', '1', 'GO!'];
  seq.forEach((label, i) => {
    setTimeout(() => {
      if (state.phase !== 'COUNTDOWN') return;
      numEl.textContent = label;
      numEl.style.animation = 'none';
      void numEl.offsetWidth;
      numEl.style.animation = '';
      if (label === 'GO!') sound.go();
      else sound.countdown();
    }, i * 750);
  });
}

function applyQuestion(msg) {
  clearUiTimer();
  clearBuzzerTyping();
  state.currentQuestion = msg;
  state.mySelectedChoice = null;
  state.lastTickSecond = null;
  showPhase('QUESTION');

  $('quiz-progress').textContent = `第 ${msg.questionIndex + 1} / ${msg.totalQuestions} 問`;
  $('quiz-category').textContent = getCategoryLabel(msg.category, msg.subCategory);
  const diffId = normalizeDifficulty(msg.difficulty);
  const diffMeta = getDifficultyMeta(diffId);
  const diffBadge = $('quiz-difficulty');
  diffBadge.textContent = `${diffMeta.icon} ${diffMeta.short}`;
  diffBadge.className = `pill pill-diff-${diffId}`;
  $('reveal-panel').classList.add('hidden');
  updateMyScoreHUD();

  const grid = $('choices-grid');
  grid.innerHTML = '';
  msg.choices.forEach((choiceText, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-btn c${idx}`;
    btn.dataset.index = String(idx);
    btn.innerHTML = `
      <span class="choice-shape">${CHOICE_SHAPES[idx]}</span>
      <span class="choice-label">${escapeHtml(choiceText)}</span>
      <span class="choice-stat hidden"></span>
    `;
    btn.addEventListener('click', () => submitMyAnswer(idx));
    grid.appendChild(btn);
  });

  if (msg.gameMode === 'buzzer') {
    state.buzzer.activePlayerId = null;
    state.buzzer.lockedOutIds = [];
    state.buzzer.shownChars = 0;
    state.buzzer.totalChars = msg.question.length;

    $('buzzer-area').classList.remove('hidden');
    $('btn-buzz').classList.remove('hidden');
    $('buzzer-status-banner').classList.add('hidden');
    $('choices-grid').classList.add('hidden');
    $('quiz-answered-count').textContent = '🚨 早押し受付中';
    updateBuzzButtonState();
    startBuzzerTyping(msg.question, 0);
    return;
  }

  $('buzzer-area').classList.add('hidden');
  $('choices-grid').classList.remove('hidden');
  $('question-text').classList.remove('typing');
  $('question-text').textContent = msg.question;
  updateAnsweredCountUI(0, msg.totalPlayers);

  // タイマー開始
  startCountdownBar(msg.timeLimit);
}

function startCountdownBar(seconds) {
  clearUiTimer();
  const startedAt = Date.now();
  const limitMs = seconds * 1000;
  const circle = $('timer-circle');
  const fill = $('timer-bar-fill');
  circle.classList.remove('urgent');
  fill.classList.remove('urgent');

  const updateTimer = () => {
    const elapsed = Date.now() - startedAt;
    const remainMs = Math.max(0, limitMs - elapsed);
    const remainSec = Math.ceil(remainMs / 1000);
    const pct = (remainMs / limitMs) * 100;

    $('timer-text').textContent = String(remainSec);
    fill.style.width = `${pct}%`;

    if (remainSec <= 5 && remainSec > 0) {
      circle.classList.add('urgent');
      fill.classList.add('urgent');
      if (state.lastTickSecond !== remainSec) {
        state.lastTickSecond = remainSec;
        sound.tick();
      }
    }

    if (remainMs <= 0) {
      clearUiTimer();
    }
  };

  updateTimer();
  state.uiTimerInterval = setInterval(updateTimer, 80);
}

function startBuzzerTyping(fullText, fromChars) {
  clearBuzzerTyping();
  state.buzzer.shownChars = fromChars;
  const qEl = $('question-text');
  qEl.classList.add('typing');
  qEl.textContent = fullText.slice(0, fromChars);

  const fill = $('timer-bar-fill');
  $('timer-circle').classList.remove('urgent');
  fill.classList.remove('urgent');
  $('timer-text').textContent = '🚨';
  fill.style.width = `${Math.min(100, (fromChars / Math.max(1, fullText.length)) * 100)}%`;

  if (fromChars >= fullText.length) {
    qEl.classList.remove('typing');
    startCountdownBar(8);
    return;
  }

  state.buzzer.typeIntervalId = setInterval(() => {
    state.buzzer.shownChars += 1;
    qEl.textContent = fullText.slice(0, state.buzzer.shownChars);
    fill.style.width = `${Math.min(100, (state.buzzer.shownChars / Math.max(1, fullText.length)) * 100)}%`;
    if (state.buzzer.shownChars >= fullText.length) {
      clearBuzzerTyping();
      qEl.classList.remove('typing');
      startCountdownBar(8);
    }
  }, state.buzzer.charIntervalMs);
}

function clearBuzzerTyping() {
  if (state.buzzer.typeIntervalId) {
    clearInterval(state.buzzer.typeIntervalId);
    state.buzzer.typeIntervalId = null;
  }
}

function triggerMyBuzz() {
  if (state.phase !== 'QUESTION' || state.currentQuestion?.gameMode !== 'buzzer') return;
  if (state.buzzer.activePlayerId !== null) return;
  if (state.buzzer.lockedOutIds.includes(state.myId)) return;

  if (state.role === 'host') {
    hostHandleBuzz(state.myId);
  } else {
    state.network?.send({ type: 'BUZZ' });
  }
}

function updateBuzzButtonState() {
  const btn = $('btn-buzz');
  const isLocked = state.buzzer.lockedOutIds.includes(state.myId);
  const someoneActive = state.buzzer.activePlayerId !== null;
  btn.disabled = isLocked || someoneActive;
  if (isLocked) {
    btn.querySelector('.buzz-main').textContent = 'お手つき済';
    btn.querySelector('.buzz-sub').textContent = 'この問題は回答できません';
  } else if (someoneActive) {
    btn.querySelector('.buzz-main').textContent = '回答中...';
    btn.querySelector('.buzz-sub').textContent = '結果をお待ちください';
  } else {
    btn.querySelector('.buzz-main').textContent = '早押し！';
    btn.querySelector('.buzz-sub').textContent = 'クリック または Space / Enter キー';
  }
}

function applyBuzzClaimed(msg) {
  clearBuzzerTyping();
  sound.buzzer();
  state.buzzer.activePlayerId = msg.playerId;
  state.buzzer.shownChars = msg.shownChars;
  state.mySelectedChoice = null;
  $('question-text').classList.remove('typing');
  $('question-text').textContent = state.currentQuestion.question.slice(0, msg.shownChars) + (msg.shownChars < state.currentQuestion.question.length ? '／' : '');

  const isMe = msg.playerId === state.myId;
  const banner = $('buzzer-status-banner');
  banner.classList.remove('hidden', 'is-you', 'is-penalty');
  banner.classList.add(isMe ? 'is-you' : 'active');
  banner.textContent = isMe
    ? `⚡ あなたが回答権を獲得！${msg.answerTimeSec}秒以内に4択を選んでください！`
    : `⚡ ${msg.playerAvatar} ${msg.playerName} さんが早押し！回答中...`;

  $('quiz-answered-count').textContent = `⚡ ${msg.playerName} 回答中`;
  $('btn-buzz').classList.add('hidden');
  $('choices-grid').classList.remove('hidden');

  document.querySelectorAll('.choice-btn').forEach((btn) => {
    btn.disabled = !isMe;
    btn.classList.remove('selected', 'dimmed', 'correct');
  });

  startCountdownBar(msg.answerTimeSec);
}

function applyBuzzWrong(msg) {
  clearUiTimer();
  sound.wrong();
  state.players = msg.players;
  state.buzzer.activePlayerId = null;
  state.buzzer.lockedOutIds = msg.lockedOutIds;
  updateMyScoreHUD();

  const banner = $('buzzer-status-banner');
  banner.classList.remove('hidden', 'is-you');
  banner.classList.add('is-penalty');
  banner.textContent = `❌ ${msg.playerName} さんがお手つき（-${msg.penalty} pts）！他のプレイヤーは早押しチャンス！`;

  $('quiz-answered-count').textContent = '🚨 早押し再開！';
  $('choices-grid').classList.add('hidden');
  $('btn-buzz').classList.remove('hidden');
  updateBuzzButtonState();

  startBuzzerTyping(state.currentQuestion.question, msg.resumeFromChars);
}

function submitMyAnswer(choiceIndex) {
  if (state.phase !== 'QUESTION' || state.mySelectedChoice !== null) return;
  if (state.currentQuestion?.gameMode === 'buzzer' && state.buzzer.activePlayerId !== state.myId) return;
  state.mySelectedChoice = choiceIndex;
  sound.click();

  document.querySelectorAll('.choice-btn').forEach((btn, idx) => {
    btn.disabled = true;
    if (idx === choiceIndex) btn.classList.add('selected');
    else btn.classList.add('dimmed');
  });

  if (state.role === 'host') {
    if (state.settings.gameMode === 'buzzer') {
      hostHandleBuzzerAnswer(state.myId, choiceIndex);
    } else {
      hostRecordAnswer(state.myId, choiceIndex);
    }
  } else {
    state.network?.send({ type: 'ANSWER', choiceIndex });
  }
}

function updateAnsweredCountUI(answered, total) {
  $('quiz-answered-count').textContent = `回答済 ${answered} / ${total}`;
}

function updateMyScoreHUD() {
  const me = state.players.find((p) => p.id === state.myId);
  $('quiz-my-score').textContent = `${me ? me.score.toLocaleString() : 0} pts`;
}

function applyReveal(msg) {
  clearUiTimer();
  clearBuzzerTyping();
  state.phase = 'REVEAL';
  state.players = msg.players;
  state.lastReveal = msg;
  updateMyScoreHUD();

  if (msg.gameMode === 'buzzer') {
    $('question-text').classList.remove('typing');
    if (msg.fullQuestion) $('question-text').textContent = msg.fullQuestion;
    $('buzzer-area').classList.add('hidden');
    $('choices-grid').classList.remove('hidden');
  }

  const totalAnswers = msg.distribution.reduce((a, b) => a + b, 0);

  document.querySelectorAll('.choice-btn').forEach((btn, idx) => {
    btn.disabled = true;
    const stat = btn.querySelector('.choice-stat');
    const count = msg.distribution[idx] || 0;
    const pct = totalAnswers > 0 ? Math.round((count / totalAnswers) * 100) : 0;
    stat.textContent = `${count}人 (${pct}%)`;
    stat.classList.remove('hidden');

    if (idx === msg.answerIndex) {
      btn.classList.remove('dimmed');
      btn.classList.add('correct');
    } else {
      btn.classList.add('dimmed');
    }
  });

  const myRes = msg.playerResults[state.myId];
  const statusEl = $('reveal-status');
  const ptsEl = $('reveal-points');

  if (msg.gameMode === 'buzzer') {
    if (msg.buzzerWinner) {
      const w = msg.buzzerWinner;
      if (w.playerId === state.myId) {
        sound.correct();
        statusEl.textContent = `⭕ 早押し正解！${w.streak >= 2 ? ` 🔥 ${w.streak}連続！` : ''}`;
        statusEl.className = 'reveal-status ok';
        const bd = [`基本 +${w.basePoints}`, `早押し +${w.speedBonus}`];
        if (w.comboBonus > 0) bd.push(`コンボ +${w.comboBonus}`);
        ptsEl.textContent = `+${w.gained} pts（${bd.join(' / ')}）`;
      } else {
        sound.wrong();
        statusEl.textContent = `⚡ ${w.playerAvatar} ${w.playerName} さんが早押し正解！`;
        statusEl.className = 'reveal-status';
        ptsEl.textContent = myRes?.lockedOut ? '-200 pts（お手つき）' : '+0 pts';
      }
    } else {
      sound.wrong();
      statusEl.textContent = '⏰ 正解者なし（スルー／全員お手つき）';
      statusEl.className = 'reveal-status ng';
      ptsEl.textContent = myRes?.lockedOut ? '-200 pts（お手つき）' : '+0 pts';
    }
  } else if (myRes?.correct) {
    sound.correct();
    statusEl.textContent = `⭕ 正解！${myRes.streak >= 2 ? ` 🔥 ${myRes.streak}連続コンボ！` : ''}`;
    statusEl.className = 'reveal-status ok';
    const breakdown = [`基本 +${myRes.basePoints}`, `早押し +${myRes.speedBonus}`];
    if (myRes.comboBonus > 0) breakdown.push(`コンボ +${myRes.comboBonus}`);
    ptsEl.textContent = `+${myRes.gained} pts（${breakdown.join(' / ')}）`;
  } else {
    sound.wrong();
    statusEl.textContent = myRes?.choiceIndex === null ? '⏰ 時間切れ…' : '❌ ざんねん！不正解';
    statusEl.className = 'reveal-status ng';
    ptsEl.textContent = '+0 pts';
  }

  const expEl = $('reveal-explanation');
  if (msg.explanation) {
    expEl.textContent = `💡 解説：${msg.explanation}`;
    expEl.classList.remove('hidden');
  } else {
    expEl.classList.add('hidden');
  }

  $('btn-next-step').textContent = msg.isLast ? '最終結果を見る 🏆' : 'ランキングを見る →';
  $('reveal-next-hint').textContent =
    state.role === 'host' ? '確認が終わったらボタンを押して次へ進んでください' : 'ホストが次へ進めるのを待っています...';
  $('reveal-panel').classList.remove('hidden');
}

function applyLeaderboard(msg) {
  state.players = msg.players;
  showPhase('LEADERBOARD');
  $('leaderboard-progress').textContent = `${msg.questionNumber} / ${msg.totalQuestions} 問終了`;
  renderRankingList($('leaderboard-list'), msg.players, true);
  $('leaderboard-hint').textContent =
    state.role === 'host' ? '準備ができたら次の問題へ進みましょう！' : 'ホストが次の問題を出題するのを待っています...';
}

function applyResults(msg) {
  state.players = msg.players;
  showPhase('RESULTS');
  sound.fanfare();
  startConfetti();

  // 表彰台（2位・1位・3位の順に表示）
  const podium = $('podium');
  podium.innerHTML = '';
  const top3 = msg.players.slice(0, 3);
  const order = [1, 0, 2]; // index in top3
  order.forEach((rankIdx) => {
    const p = top3[rankIdx];
    if (!p) return;
    const rankNum = rankIdx + 1;
    const medal = rankNum === 1 ? '👑' : rankNum === 2 ? '🥈' : '🥉';
    const slot = document.createElement('div');
    slot.className = `podium-slot podium-${rankNum}`;
    slot.innerHTML = `
      <div class="podium-avatar">${escapeHtml(p.avatar)}</div>
      <div class="podium-name">${escapeHtml(p.name)}</div>
      <div class="podium-score">${p.score.toLocaleString()} pts</div>
      <div class="podium-bar">${medal} ${rankNum}</div>
    `;
    podium.appendChild(slot);
  });

  renderRankingList($('final-ranking-list'), msg.players, false);
}

function renderRankingList(listEl, players, showDelta) {
  listEl.innerHTML = '';
  players.forEach((p, idx) => {
    const rank = idx + 1;
    const li = document.createElement('li');
    li.className = `ranking-item rank-${rank <= 3 ? rank : 'other'}${p.id === state.myId ? ' is-me' : ''}`;
    li.innerHTML = `
      <div class="ranking-left">
        <span class="rank-num">${rank}</span>
        <span class="player-avatar">${escapeHtml(p.avatar)}</span>
        <span>${escapeHtml(p.name)}${p.id === state.myId ? ' (あなた)' : ''}</span>
      </div>
      <div class="ranking-right">
        ${p.streak >= 2 ? `<span class="combo-badge">🔥 ${p.streak}連続</span>` : ''}
        ${showDelta && p.lastDelta > 0 ? `<span class="delta-val">+${p.lastDelta}</span>` : ''}
        <span class="score-val">${p.score.toLocaleString()} pts</span>
      </div>
    `;
    listEl.appendChild(li);
  });
}

function clearUiTimer() {
  if (state.uiTimerInterval) {
    clearInterval(state.uiTimerInterval);
    state.uiTimerInterval = null;
  }
}

// ==========================================
// 自作問題エディタ
// ==========================================
function bindEditorEvents() {
  $('btn-open-editor').addEventListener('click', () => {
    sound.click();
    $('editor-modal').classList.remove('hidden');
    renderEditorList();
  });

  const closeEditor = () => {
    $('editor-modal').classList.add('hidden');
    resetEditorForm();
    updateAvailableQuestionCount();
  };

  $('btn-close-editor').addEventListener('click', closeEditor);
  $('editor-backdrop').addEventListener('click', closeEditor);

  $('ed-cancel-edit').addEventListener('click', resetEditorForm);

  $('editor-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = $('ed-id').value;
    const category = $('ed-category').value;
    const difficulty = normalizeDifficulty($('ed-difficulty').value);
    const question = $('ed-question').value.trim();
    const choices = [0, 1, 2, 3].map((i) => $(`ed-choice-${i}`).value.trim());
    const answerIndex = Number(document.querySelector('input[name="ed-answer"]:checked').value);
    const explanation = $('ed-explanation').value.trim();

    const item = {
      id: editId || 'custom-' + Date.now(),
      category,
      difficulty,
      question,
      choices,
      answerIndex,
      explanation,
    };

    if (!isValidQuestion(item)) {
      toast('問題文と4つの選択肢をすべて入力してください。', 'error');
      return;
    }

    const list = loadCustomQuestions();
    if (editId) {
      const idx = list.findIndex((q) => q.id === editId);
      if (idx !== -1) list[idx] = item;
      toast('問題を更新しました！', 'success');
    } else {
      list.unshift(item);
      toast('自作問題を追加しました！', 'success');
    }

    saveCustomQuestions(list);
    resetEditorForm();
    renderEditorList();
    updateAvailableQuestionCount();
  });

  // JSON書き出し
  $('btn-export-json').addEventListener('click', () => {
    const list = loadCustomQuestions();
    if (list.length === 0) {
      toast('書き出す自作問題がまだありません。', 'error');
      return;
    }
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz-arena-questions.json';
    a.click();
    URL.revokeObjectURL(url);
    toast(`${list.length}問をJSONファイルに書き出しました。`, 'success');
  });

  // JSON読み込み
  $('input-import-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error('invalid');
      const valid = parsed.filter(isValidQuestion).map((q, idx) => ({
        ...q,
        id: q.id || `imp-${Date.now()}-${idx}`,
        category: q.category || 'custom',
      }));
      if (valid.length === 0) {
        toast('有効な問題データが見つかりませんでした。', 'error');
        return;
      }
      const existing = loadCustomQuestions();
      saveCustomQuestions([...valid, ...existing]);
      renderEditorList();
      updateAvailableQuestionCount();
      toast(`${valid.length}問の自作問題を読み込みました！`, 'success');
    } catch {
      toast('JSONファイルの読み込みに失敗しました。', 'error');
    } finally {
      e.target.value = '';
    }
  });
}

function renderEditorList() {
  const list = loadCustomQuestions();
  $('ed-count').textContent = String(list.length);
  const ul = $('ed-question-list');
  ul.innerHTML = '';

  if (list.length === 0) {
    ul.innerHTML = '<li class="hint-text">まだ自作問題はありません。左のフォームから追加できます！</li>';
    return;
  }

  list.forEach((q) => {
    const li = document.createElement('li');
    li.className = 'ed-item';
    const diffMeta = getDifficultyMeta(normalizeDifficulty(q.difficulty));
    li.innerHTML = `
      <div>
        <div class="ed-item-q">${escapeHtml(q.question)}</div>
        <div class="ed-item-meta">${getCategoryLabel(q.category)} ／ ${diffMeta.icon} ${diffMeta.short} ／ 正解: ${escapeHtml(q.choices[q.answerIndex])}</div>
      </div>
      <div class="ed-item-actions">
        <button type="button" class="btn btn-ghost btn-xs btn-ed-edit">編集</button>
        <button type="button" class="btn btn-danger-ghost btn-xs btn-ed-del">削除</button>
      </div>
    `;
    li.querySelector('.btn-ed-edit').addEventListener('click', () => loadIntoEditorForm(q));
    li.querySelector('.btn-ed-del').addEventListener('click', () => {
      const updated = loadCustomQuestions().filter((item) => item.id !== q.id);
      saveCustomQuestions(updated);
      renderEditorList();
      updateAvailableQuestionCount();
      toast('問題を削除しました。');
    });
    ul.appendChild(li);
  });
}

function loadIntoEditorForm(q) {
  $('ed-id').value = q.id;
  $('ed-category').value = q.category || 'custom';
  $('ed-difficulty').value = normalizeDifficulty(q.difficulty);
  $('ed-question').value = q.question;
  q.choices.forEach((c, i) => {
    $(`ed-choice-${i}`).value = c;
  });
  const radio = document.querySelector(`input[name="ed-answer"][value="${q.answerIndex}"]`);
  if (radio) radio.checked = true;
  $('ed-explanation').value = q.explanation || '';
  $('ed-submit-btn').textContent = '💾 変更を保存';
  $('ed-cancel-edit').classList.remove('hidden');
}

function resetEditorForm() {
  $('editor-form').reset();
  $('ed-id').value = '';
  $('ed-submit-btn').textContent = '＋ 問題を追加';
  $('ed-cancel-edit').classList.add('hidden');
}

// ==========================================
// ユーティリティ＆紙吹雪
// ==========================================
function toast(message, type = 'info') {
  const container = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(successMsg, 'success');
  } catch {
    prompt('以下をコピーしてください:', text);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let confettiAnimId = null;
function startConfetti() {
  stopConfetti();
  const canvas = $('confetti-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#fbbf24', '#6366f1', '#22d3ee', '#ef4444', '#22c55e', '#f472b6'];
  const pieces = Array.from({ length: 110 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height,
    w: 7 + Math.random() * 6,
    h: 10 + Math.random() * 8,
    color: colors[Math.floor(Math.random() * colors.length)],
    vy: 2 + Math.random() * 3.5,
    vx: (Math.random() - 0.5) * 2,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.16,
  }));

  const loop = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y > canvas.height + 20) {
        p.y = -20;
        p.x = Math.random() * canvas.width;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    confettiAnimId = requestAnimationFrame(loop);
  };
  loop();
}

function stopConfetti() {
  if (confettiAnimId) {
    cancelAnimationFrame(confettiAnimId);
    confettiAnimId = null;
  }
  const canvas = $('confetti-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
}

init();
