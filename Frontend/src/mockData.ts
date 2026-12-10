import type { Clip } from './types';

export const SAMPLE_URLS = [
  {
    name: 'Beat Procrastination (2m)',
    url: 'https://www.youtube.com/watch?v=0CmtDk-joT4',
    duration: '2m 11s',
    title: 'Two 2-minute Rules to Beat Procrastination',
    clipsCount: 3,
  },
  {
    name: 'Open Source AI Setup',
    url: 'https://www.youtube.com/watch?v=92kMgGv5TNU',
    duration: '8m 15s',
    title: 'How to USE the #1 Open Source Model',
    clipsCount: 5,
  },
  {
    name: 'Me at the zoo (Classic)',
    url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    duration: '0m 19s',
    title: 'Me at the zoo',
    clipsCount: 1,
  },
  {
    name: 'Crazy4U Music Video',
    url: 'https://www.youtube.com/watch?v=efvZkV53RbU',
    duration: '3m 10s',
    title: 'Crazy4U (Official Video)',
    clipsCount: 4,
  }
];

export const MOCK_CLIPS: Clip[] = [
  {
    id: 'clip-1',
    title: '🔥 The 3-Second Rule That Got Me 50M Views',
    duration: '0:42',
    startTime: '04:12',
    endTime: '04:54',
    viralityScore: 98,
    hookSummary: 'High emotional punch line in the first 1.8 seconds with immediate curiosity loop.',
    transcriptSnippet: 'If you fail the first 3 seconds, 99% of people scroll away instantly.',
    aspectRatio: '9:16',
    hashtags: ['#CreatorTips', '#ViralShorts', '#GrowthHacks', '#Shortify'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1579202673506-ca3ce28943ef?auto=format&fit=crop&w=600&q=80',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    viewsEstimate: '250K - 1.2M',
    captionStyle: 'hormozi'
  },
  {
    id: 'clip-2',
    title: '🧠 Why Your Brain Craves High-Dopamine Content',
    duration: '0:58',
    startTime: '12:30',
    endTime: '13:28',
    viralityScore: 94,
    hookSummary: 'Strong neuroscience insight with surprising twist about focus.',
    transcriptSnippet: 'Dopamine isn\'t pleasure. It is the anticipation of pleasure that drives action.',
    aspectRatio: '9:16',
    hashtags: ['#Neuroscience', '#Mindset', '#Focus', '#Productivity'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    viewsEstimate: '180K - 850K',
    captionStyle: 'beast'
  },
  {
    id: 'clip-3',
    title: '💡 How to Make $10k/Month with AI Short Videos',
    duration: '0:35',
    startTime: '28:15',
    endTime: '28:50',
    viralityScore: 96,
    hookSummary: 'Direct monetary benefit hook with step-by-step actionable summary.',
    transcriptSnippet: 'Stop overthinking the algorithm. Just convert long podcasts into viral clips.',
    aspectRatio: '9:16',
    hashtags: ['#SideHustle', '#AISaaS', '#ShortsAutomation', '#Business'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    viewsEstimate: '320K - 1.5M',
    captionStyle: 'hormozi'
  },
  {
    id: 'clip-4',
    title: '⚡ The Secret AI Tool Top Creators Don\'t Tell You',
    duration: '0:48',
    startTime: '35:10',
    endTime: '35:58',
    viralityScore: 91,
    hookSummary: 'Contrarian opinion with high retention hook.',
    transcriptSnippet: 'The biggest channels aren\'t editing manually anymore. They use automated AI pipelines.',
    aspectRatio: '9:16',
    hashtags: ['#ContentStrategy', '#AIEditing', '#ReelsTips'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    viewsEstimate: '140K - 600K',
    captionStyle: 'neon'
  }
];
