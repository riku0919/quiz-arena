// デフォルトサンプル問題＆自作問題管理モジュール

export const CATEGORIES = [
  { id: 'all', label: 'すべてのジャンル', icon: '🎲' },
  { id: 'general', label: '雑学・一般常識', icon: '💡' },
  { id: 'it', label: 'IT・テクノロジー', icon: '💻' },
  { id: 'science', label: '科学・自然', icon: '🔬' },
  { id: 'world', label: '地理・歴史', icon: '🌍' },
  { id: 'culture', label: 'エンタメ・文化', icon: '🎬' },
  { id: 'custom', label: '自作問題', icon: '✏️' },
];

export const DEFAULT_QUESTIONS = [
  // 雑学・一般常識
  {
    id: 'def-1',
    category: 'general',
    question: '日本の都道府県で、面積が2番目に大きいのはどこ？',
    choices: ['岩手県', '福島県', '長野県', '新潟県'],
    answerIndex: 0,
    explanation: '1位は北海道、2位は岩手県（約15,275 km²）、3位は福島県です。',
  },
  {
    id: 'def-2',
    category: 'general',
    question: '「マグロ」の寿司ネタで、「大トロ」「中トロ」に対して脂が少ない赤い部分を何と呼ぶ？',
    choices: ['赤身', '背トロ', 'カマ', 'ネギトロ'],
    answerIndex: 0,
    explanation: 'マグロの中心部に近い脂の少ない部分は「赤身」と呼ばれます。',
  },
  {
    id: 'def-3',
    category: 'general',
    question: 'トランプのマーク（スート）のうち、季節の「秋」を表すとされるのはどれ？',
    choices: ['ダイヤ', 'クラブ', 'ハート', 'スペード'],
    answerIndex: 0,
    explanation: '一般的にクラブが春、ハートが夏、ダイヤが秋、スペードが冬を表すとされます。',
  },
  {
    id: 'def-4',
    category: 'general',
    question: '1オクターブの音階は、白鍵と黒鍵を合わせて半音いくつ分？',
    choices: ['12個', '8個', '10個', '14個'],
    answerIndex: 0,
    explanation: 'ドから次のドまでは、白鍵7つと黒鍵5つを合わせた12個の半音で構成されます。',
  },
  {
    id: 'def-5',
    category: 'general',
    question: '日本で初めて「国民栄誉賞」を受賞した人物は誰？',
    choices: ['王貞治', '美空ひばり', '長嶋茂雄', '黒澤明'],
    answerIndex: 0,
    explanation: '1977年、通算本塁打世界新記録（756号）を達成した王貞治氏に第1号が贈られました。',
  },

  // IT・テクノロジー
  {
    id: 'def-6',
    category: 'it',
    question: 'HTTPステータスコード「404」の意味として正しいものはどれ？',
    choices: ['Not Found（見つからない）', 'Forbidden（アクセス禁止）', 'Internal Server Error', 'Bad Request'],
    answerIndex: 0,
    explanation: '404 Not Found はリクエストされたリソースがサーバー上に見つからないことを表します。',
  },
  {
    id: 'def-7',
    category: 'it',
    question: 'プログラミング言語「Python」の名前の由来は何？',
    choices: ['イギリスのコメディ番組', '開発者が飼っていた大蛇', 'ギリシャ神話の怪物', '高速処理の略称'],
    answerIndex: 0,
    explanation: '開発者グイド・ヴァンロッサムが好きだったイギリスのコメディ番組『空飛ぶモンティ・パイソン』が由来です。',
  },
  {
    id: 'def-8',
    category: 'it',
    question: '1バイト（1 Byte）は何ビット（bit）？',
    choices: ['8ビット', '4ビット', '16ビット', '10ビット'],
    answerIndex: 0,
    explanation: '1バイトは8ビットで構成され、2の8乗＝256通りの値を表現できます。',
  },
  {
    id: 'def-9',
    category: 'it',
    question: 'Webページの見た目を装飾するためのスタイルシート言語はどれ？',
    choices: ['CSS', 'SQL', 'SSH', 'CSV'],
    answerIndex: 0,
    explanation: 'CSS（Cascading Style Sheets）はHTML文書のレイアウトや色、フォントなどを指定します。',
  },
  {
    id: 'def-10',
    category: 'it',
    question: 'バージョン管理システム「Git」を最初に開発した人物は誰？',
    choices: ['リーナス・トーバルズ', 'ティム・バーナーズ＝リー', 'ジェームズ・ゴスリン', 'ブレンダン・アイク'],
    answerIndex: 0,
    explanation: 'Linuxカーネルの開発者でもあるリーナス・トーバルズ氏が2005年に開発しました。',
  },

  // 科学・自然
  {
    id: 'def-11',
    category: 'science',
    question: '太陽系の惑星の中で、最も大きいのはどれ？',
    choices: ['木星', '土星', '天王星', '海王星'],
    answerIndex: 0,
    explanation: '木星の直径は地球の約11倍で、太陽系最大の惑星です。',
  },
  {
    id: 'def-12',
    category: 'science',
    question: '元素記号「Au」が表す元素は何？',
    choices: ['金', '銀', 'アルミニウム', '銅'],
    answerIndex: 0,
    explanation: 'ラテン語で「光り輝くもの」を意味する Aurum に由来します。銀は Ag です。',
  },
  {
    id: 'def-13',
    category: 'science',
    question: '空気中で最も多く含まれている気体はどれ？',
    choices: ['窒素', '酸素', '二酸化炭素', 'アルゴン'],
    answerIndex: 0,
    explanation: '乾燥空気の約78%が窒素、約21%が酸素、約0.9%がアルゴンです。',
  },
  {
    id: 'def-14',
    category: 'science',
    question: '人間の体の中で、最も硬い組織はどこ？',
    choices: ['歯のエナメル質', '大腿骨', '頭蓋骨', '爪'],
    answerIndex: 0,
    explanation: '歯の表面を覆うエナメル質はモース硬度7程度で、水晶と同じくらいの硬さがあります。',
  },
  {
    id: 'def-15',
    category: 'science',
    question: '光が1年間に進む距離を表す単位は何？',
    choices: ['光年', 'パーセク', '天文単位', 'オングストローム'],
    answerIndex: 0,
    explanation: '1光年は約9兆4600億キロメートルに相当します。',
  },

  // 地理・歴史
  {
    id: 'def-16',
    category: 'world',
    question: 'オーストラリアの首都はどこ？',
    choices: ['キャンベラ', 'シドニー', 'メルボルン', 'ブリスベン'],
    answerIndex: 0,
    explanation: 'シドニーとメルボルンの首都誘致争いの折衷案として、両都市の間に計画都市キャンベラが建設されました。',
  },
  {
    id: 'def-17',
    category: 'world',
    question: '関ヶ原の戦いが起きたのは西暦何年？',
    choices: ['1600年', '1582年', '1603年', '1615年'],
    answerIndex: 0,
    explanation: '1600年に徳川家康率いる東軍と石田三成らの西軍が戦い、東軍が勝利しました。',
  },
  {
    id: 'def-18',
    category: 'world',
    question: '世界で最も面積が小さい国はどこ？',
    choices: ['バチカン市国', 'モナコ公国', 'ナウル共和国', 'サンマリノ共和国'],
    answerIndex: 0,
    explanation: 'バチカン市国の面積は約0.44 km²で、東京ディズニーランドより小さい面積です。',
  },
  {
    id: 'def-19',
    category: 'world',
    question: '世界遺産「マチュ・ピチュ」がある南米の国はどこ？',
    choices: ['ペルー', 'チリ', 'ボリビア', 'メキシコ'],
    answerIndex: 0,
    explanation: 'ペルーのアンデス山脈の標高約2,430mの尾根に位置するインカ帝国の遺跡です。',
  },
  {
    id: 'def-20',
    category: 'world',
    question: '江戸幕府の初代将軍・徳川家康が開府したのは西暦何年？',
    choices: ['1603年', '1600年', '1590年', '1615年'],
    answerIndex: 0,
    explanation: '1603年に征夷大将軍に任じられ、江戸幕府を開きました。',
  },

  // エンタメ・文化
  {
    id: 'def-21',
    category: 'culture',
    question: 'スタジオジブリ作品で、主人公の名前が「荻野千尋」である映画はどれ？',
    choices: ['千と千尋の神隠し', 'もののけ姫', 'ハウルの動く城', '崖の上のポニョ'],
    answerIndex: 0,
    explanation: '2001年公開の『千と千尋の神隠し』の主人公。湯婆婆に名前を奪われ「千」と呼ばれます。',
  },
  {
    id: 'def-22',
    category: 'culture',
    question: '将棋の駒で、初期配置で盤上に最も多く並んでいる駒はどれ？',
    choices: ['歩兵', '香車', '桂馬', '銀将'],
    answerIndex: 0,
    explanation: '先手・後手それぞれ9枚ずつ、合計18枚の歩兵が並びます。',
  },
  {
    id: 'def-23',
    category: 'culture',
    question: 'ベートーヴェンの交響曲第9番の通称はどれ？',
    choices: ['合唱', '運命', '田園', '英雄'],
    answerIndex: 0,
    explanation: '第4楽章にシラーの詩『歓喜の歌』による合唱が取り入れられていることから「合唱」と呼ばれます。',
  },
  {
    id: 'def-24',
    category: 'culture',
    question: 'バスケットボールの公式試合で、1チームが同時にコートに立てる人数は何人？',
    choices: ['5人', '6人', '7人', '4人'],
    answerIndex: 0,
    explanation: '1チーム5人対5人で行われます。',
  },
  {
    id: 'def-25',
    category: 'culture',
    question: '名画『モナ・リザ』を描いたルネサンス期の芸術家は誰？',
    choices: ['レオナルド・ダ・ヴィンチ', 'ミケランジェロ', 'ラファエロ', 'フェルメール'],
    answerIndex: 0,
    explanation: '現在はフランスのルーヴル美術館に所蔵されています。',
  },
];

const STORAGE_KEY = 'quiz_party_custom_questions_v1';

export function loadCustomQuestions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidQuestion);
  } catch {
    return [];
  }
}

export function saveCustomQuestions(questions) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
}

export function isValidQuestion(q) {
  return (
    q &&
    typeof q.question === 'string' &&
    q.question.trim().length > 0 &&
    Array.isArray(q.choices) &&
    q.choices.length === 4 &&
    q.choices.every((c) => typeof c === 'string' && c.trim().length > 0) &&
    typeof q.answerIndex === 'number' &&
    q.answerIndex >= 0 &&
    q.answerIndex <= 3
  );
}

export function getAllQuestions() {
  const custom = loadCustomQuestions().map((q) => ({
    ...q,
    isCustom: true,
    category: q.category || 'custom',
  }));
  const defaults = DEFAULT_QUESTIONS.map((q) => ({ ...q, isCustom: false }));
  return [...custom, ...defaults];
}

export function getQuestionsByCategory(categoryId) {
  const all = getAllQuestions();
  if (categoryId === 'all') return all;
  if (categoryId === 'custom') return all.filter((q) => q.isCustom);
  return all.filter((q) => q.category === categoryId);
}

/**
 * 出題用に問題と選択肢をシャッフルしたコピーを返す
 */
export function prepareQuizDeck(categoryId, count) {
  const pool = [...getQuestionsByCategory(categoryId)];
  shuffleArray(pool);
  const selected = count === 'all' ? pool : pool.slice(0, Number(count));

  return selected.map((q) => {
    const indexed = q.choices.map((text, idx) => ({
      text,
      isCorrect: idx === q.answerIndex,
    }));
    shuffleArray(indexed);
    return {
      id: q.id,
      category: q.category,
      question: q.question,
      choices: indexed.map((c) => c.text),
      answerIndex: indexed.findIndex((c) => c.isCorrect),
      explanation: q.explanation || '',
    };
  });
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function getCategoryLabel(categoryId) {
  const found = CATEGORIES.find((c) => c.id === categoryId);
  return found ? `${found.icon} ${found.label}` : '💡 クイズ';
}
