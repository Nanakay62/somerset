import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';

export function createDashboardTour(onComplete) {
  const driverObj = driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    overlayColor: 'rgba(15, 23, 42, 0.65)',
    stagePadding: 6,
    stageRadius: 8,
    popoverClass: 'somerset-tour-popover',
    nextBtnText: 'Next →',
    prevBtnText: '← Back',
    doneBtnText: 'Got it! 🚀',
    progressText: '{{current}} of {{total}}',
    steps: [
      {
        element: '#tour-create-link',
        popover: {
          title: '✨ 1. Name Your Product',
          description:
            'Start by giving your smart link a recognizable name. You can also customize the short slug URL (e.g. /l/headphones).',
          side: 'bottom',
          align: 'start',
        },
      },
      {
        element: '#tour-default-url',
        popover: {
          title: '🌐 2. Default Destination URL',
          description:
            'Set your default affiliate link (e.g. Amazon US). Any visitor whose country is not specifically targeted will go here.',
          side: 'bottom',
          align: 'start',
        },
      },
      {
        element: '#tour-country-routing',
        popover: {
          title: '📍 3. Country Geo-Routing',
          description:
            'Add country-specific links (e.g. UK → Amazon UK, GH → Jumia Ghana). International visitors will automatically route to their local store to maximize your conversions!',
          side: 'top',
          align: 'start',
        },
      },
      {
        element: '#tour-links-list',
        popover: {
          title: '📊 4. Your Links & Analytics',
          description:
            'All your generated smart links appear here. Copy and share them on YouTube, TikTok, or blogs. Click "Analytics →" to inspect clicks by country, channel, and device type.',
          side: 'top',
          align: 'start',
        },
      },
    ],
    onDestroyStarted: () => {
      onComplete?.();
      driverObj.destroy();
    },
  });

  return driverObj;
}
