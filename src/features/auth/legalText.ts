// PLACEHOLDER legal text. Reehan will supply the final Terms & Conditions and Privacy
// Policy; replace the sections below before release (a public Privacy Policy URL is also
// needed for the App Store, Google Play, Google and Facebook sign-in).
export type LegalDoc = 'terms' | 'privacy';

type Section = { heading: string; body: string };

const placeholder = 'Placeholder text. The final wording will be added before Reyva launches.';

export const LEGAL: Record<LegalDoc, { title: string; updated: string; sections: Section[] }> = {
  terms: {
    title: 'Terms & Conditions',
    updated: 'Draft, not final',
    sections: [
      { heading: '1. Using Reyva', body: `You must be 18 or older to use Reyva. ${placeholder}` },
      {
        heading: '2. Your account',
        body: `Keep your sign-in details safe and your profile honest. ${placeholder}`,
      },
      {
        heading: '3. Community rules',
        body: `Be respectful. No harassment, hate, scams or explicit content. ${placeholder}`,
      },
      {
        heading: '4. Matches and messages',
        body: `You can only chat with people you have matched with. ${placeholder}`,
      },
      {
        heading: '5. Ending your account',
        body: `You can delete your account at any time. ${placeholder}`,
      },
      { heading: '6. Contact', body: placeholder },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Draft, not final',
    sections: [
      {
        heading: 'What we collect',
        body: `Your sign-in details (Google, Facebook or phone number), your profile and photos. ${placeholder}`,
      },
      {
        heading: 'How we use it',
        body: `To show your profile to others, find matches and keep Reyva safe. ${placeholder}`,
      },
      { heading: 'Facebook', body: 'We never post to Facebook on your behalf.' },
      {
        heading: 'Who can see it',
        body: `Other Reyva members see your public profile. ${placeholder}`,
      },
      {
        heading: 'Your choices',
        body: `You can edit or delete your data at any time. ${placeholder}`,
      },
      { heading: 'Contact', body: placeholder },
    ],
  },
};
