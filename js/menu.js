// The side menu's screens, as [href, label, icon, tab]: the user orders and hides them (settings →
// «الترتيب»). «الإعدادات» is always last and can't be hidden, so the settings stay in reach.
export const MENU = [
  ['#/home', 'الرئيسية', 'f-home', 'home'],
  ['#/mine', 'دفتري', 'f-notebook', 'mine'],
  ['#/tasbeeh', 'السبحة', 'f-beads', 'tasbeeh'],
  ['#/counter', 'العدّاد', 'f-number_symbol_square', 'counter'],
  ['#/worship', 'متابعة', 'f-checkmark_circle', 'worship'],
  ['#/radio', 'الإذاعة', 'f-mic', 'radio'],
  ['#/audio', 'الصوتيات', 'f-headphones', 'audio'],
  ['#/tools', 'الأدوات', 'f-toolbox', 'tools'], // also the khatmas, nawafil, reminders, debts and the date calculator
];
export const MENU_SETTINGS = ['#/settings', 'الإعدادات', 'f-settings', 'settings'];
