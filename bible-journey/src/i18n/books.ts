import type { Lang } from '../lib/i18n';

export const BOOK_IDS = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
export const CHAPTERS = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];

const N: Record<Lang, string> = {
  en: 'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Songs|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation',
  fr: 'Genèse|Exode|Lévitique|Nombres|Deutéronome|Josué|Juges|Ruth|1 Samuel|2 Samuel|1 Rois|2 Rois|1 Chroniques|2 Chroniques|Esdras|Néhémie|Esther|Job|Psaumes|Proverbes|Ecclésiaste|Cantique des cantiques|Ésaïe|Jérémie|Lamentations|Ézéchiel|Daniel|Osée|Joël|Amos|Abdias|Jonas|Michée|Nahum|Habacuc|Sophonie|Aggée|Zacharie|Malachie|Matthieu|Marc|Luc|Jean|Actes|Romains|1 Corinthiens|2 Corinthiens|Galates|Éphésiens|Philippiens|Colossiens|1 Thessaloniciens|2 Thessaloniciens|1 Timothée|2 Timothée|Tite|Philémon|Hébreux|Jacques|1 Pierre|2 Pierre|1 Jean|2 Jean|3 Jean|Jude|Apocalypse',
  rn: 'Itanguriro|Kuvayo|Abalewi|Guharura|Gusubira mu vyagezwe|Yosuwa|Abacamanza|Rusi|1 Samweli|2 Samweli|1 Abami|2 Abami|1 Ngoma|2 Ngoma|Ezira|Nehemiya|Esiteri|Yobu|Zaburi|Imigani|Umusiguzi|Indirimbo ya Salomo|Yesaya|Yeremiya|Gucura intimba|Ezekiyeli|Daniyeli|Hoseya|Yoweli|Amosi|Obadiya|Yona|Mika|Nahumu|Habakuki|Zefaniya|Hagayi|Zekariya|Malaki|Matayo|Mariko|Luka|Yohana|Ivyakozwe n’intumwa|Abaroma|1 Abakorinto|2 Abakorinto|Abagalatiya|Abanyefeso|Abafilipi|Abakolosayi|1 Abatesalonike|2 Abatesalonike|1 Timoteyo|2 Timoteyo|Tito|Filemoni|Abaheburayo|Yakobo|1 Petero|2 Petero|1 Yohana|2 Yohana|3 Yohana|Yuda|Ivyahishuriwe Yohana',
  rw: 'Itangiriro|Kuva|Abalewi|Kubara|Gutegeka kwa Kabiri|Yosuwa|Abacamanza|Rusi|1 Samweli|2 Samweli|1 Abami|2 Abami|1 Ngoma|2 Ngoma|Ezira|Nehemiya|Esiteri|Yobu|Zaburi|Imigani|Umubwiriza|Indirimbo ya Salomo|Yesaya|Yeremiya|Amaganya|Ezekiyeli|Daniyeli|Hoseya|Yoweli|Amosi|Obadiya|Yona|Mika|Nahumu|Habakuki|Zefaniya|Hagayi|Zekariya|Malaki|Matayo|Mariko|Luka|Yohana|Ibyakozwe n’Intumwa|Abaroma|1 Abakorinto|2 Abakorinto|Abagalatiya|Abefeso|Abafilipi|Abakolosayi|1 Abatesalonike|2 Abatesalonike|1 Timoteyo|2 Timoteyo|Tito|Filemoni|Abaheburayo|Yakobo|1 Petero|2 Petero|1 Yohana|2 Yohana|3 Yohana|Yuda|Ibyahishuwe',
  sw: 'Mwanzo|Kutoka|Mambo ya Walawi|Hesabu|Kumbukumbu la Torati|Yoshua|Waamuzi|Ruthu|1 Samweli|2 Samweli|1 Wafalme|2 Wafalme|1 Mambo ya Nyakati|2 Mambo ya Nyakati|Ezra|Nehemia|Esta|Ayubu|Zaburi|Mithali|Mhubiri|Wimbo Ulio Bora|Isaya|Yeremia|Maombolezo|Ezekieli|Danieli|Hosea|Yoeli|Amosi|Obadia|Yona|Mika|Nahumu|Habakuki|Sefania|Hagai|Zekaria|Malaki|Mathayo|Marko|Luka|Yohana|Matendo ya Mitume|Warumi|1 Wakorintho|2 Wakorintho|Wagalatia|Waefeso|Wafilipi|Wakolosai|1 Wathesalonike|2 Wathesalonike|1 Timotheo|2 Timotheo|Tito|Filemoni|Waebrania|Yakobo|1 Petro|2 Petro|1 Yohana|2 Yohana|3 Yohana|Yuda|Ufunuo',
  de: '1. Mose|2. Mose|3. Mose|4. Mose|5. Mose|Josua|Richter|Rut|1. Samuel|2. Samuel|1. Könige|2. Könige|1. Chronik|2. Chronik|Esra|Nehemia|Ester|Hiob|Psalmen|Sprüche|Prediger|Hoheslied|Jesaja|Jeremia|Klagelieder|Hesekiel|Daniel|Hosea|Joel|Amos|Obadja|Jona|Micha|Nahum|Habakuk|Zefanja|Haggai|Sacharja|Maleachi|Matthäus|Markus|Lukas|Johannes|Apostelgeschichte|Römer|1. Korinther|2. Korinther|Galater|Epheser|Philipper|Kolosser|1. Thessalonicher|2. Thessalonicher|1. Timotheus|2. Timotheus|Titus|Philemon|Hebräer|Jakobus|1. Petrus|2. Petrus|1. Johannes|2. Johannes|3. Johannes|Judas|Offenbarung',
  ar: 'التكوين|الخروج|اللاويين|العدد|التثنية|يشوع|القضاة|راعوث|صموئيل الأول|صموئيل الثاني|الملوك الأول|الملوك الثاني|أخبار الأيام الأول|أخبار الأيام الثاني|عزرا|نحميا|أستير|أيوب|المزامير|الأمثال|الجامعة|نشيد الأنشاد|إشعياء|إرميا|مراثي إرميا|حزقيال|دانيال|هوشع|يوئيل|عاموس|عوبديا|يونان|ميخا|ناحوم|حبقوق|صفنيا|حجي|زكريا|ملاخي|متى|مرقس|لوقا|يوحنا|أعمال الرسل|رومية|كورنثوس الأولى|كورنثوس الثانية|غلاطية|أفسس|فيلبي|كولوسي|تسالونيكي الأولى|تسالونيكي الثانية|تيموثاوس الأولى|تيموثاوس الثانية|تيطس|فليمون|العبرانيين|يعقوب|بطرس الأولى|بطرس الثانية|يوحنا الأولى|يوحنا الثانية|يوحنا الثالثة|يهوذا|الرؤيا',
};
const lists = Object.fromEntries(Object.entries(N).map(([l, s]) => [l, s.split('|')])) as Record<Lang, string[]>;

export const bookName = (id: string, lang: Lang) => lists[lang][BOOK_IDS.indexOf(id)] ?? id;
export const chaptersOf = (id: string) => CHAPTERS[BOOK_IDS.indexOf(id)] ?? 0;
export const isOT = (id: string) => BOOK_IDS.indexOf(id) < 39;

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f]/g, '').replace(/[أإآ]/g, 'ا').replace(/[^\p{L}\p{N}]+/gu, '');
/** Finds the book a person typed, in their language first, then in English, then in any language. */
export function findBook(q: string, lang: Lang): string | null {
  const p = plain(q);
  if (!p) return null;
  const code = BOOK_IDS.indexOf(q.trim().toUpperCase());
  if (code >= 0) return BOOK_IDS[code];
  const order = [lang, 'en', ...Object.keys(lists)] as Lang[];
  for (const exact of [true, false]) for (const l of order) {
    const i = lists[l].findIndex((n) => (exact ? plain(n) === p : p.length > 1 && plain(n).startsWith(p)));
    if (i >= 0) return BOOK_IDS[i];
  }
  return null;
}
export const matchBooks = (q: string, lang: Lang) => { const p = plain(q); return BOOK_IDS.filter((id) => plain(bookName(id, lang)).includes(p) || plain(bookName(id, 'en')).includes(p)); };
