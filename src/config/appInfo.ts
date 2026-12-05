export interface OtherAppItem {
  name: string;
  url?: string;
  status?: string;
}

export const APP_INFO = {
  name: 'Crossly',
  subtitle: 'Offline Crossword Atlas',
  version: '2.0.3',
  githubUrl: 'https://github.com/iamaffanyousuf',
  githubHandle: 'github.com/iamaffanyousuf',
  otherApps: [
    { name: 'piLynk', url: 'https://play.google.com/store/apps/details?id=com.iamaffanyousuf.pilynk&pcampaignid=web_share' },
    { name: 'openCanvas', url: 'https://opencanvas-web.onrender.com/' },
    { name: '2Million', url: 'https://2million.vercel.app/' },
    { name: 'ChestXray Analyzer', url: 'https://iamaffanyousuf-chest-xray-analyzer.hf.space/' },
  ] as OtherAppItem[],
};
