/** One quote on the review step of What's New. */
export interface StoreReviewQuote {
  title: string;
  body: string;
  author: string;
}

/**
 * Public 5-star App Store reviews (US storefront), quoted with the
 * reviewer's App Store nickname. Shortened with "…", never reworded.
 * English only: quotes stay in the words of the reviewer.
 */
export const REVIEW_QUOTES: StoreReviewQuote[] = [
  {
    title: "Simple. Practical. Effective",
    body: "I started using a mood tracker at the request of my therapist. I have found Pixy to be really great. It’s simple and beautiful and easy to use…",
    author: "808APL",
  },
  {
    title: "Game changer",
    body: "Best experience I’ve ever had using any app, period. … The developer is thoughtful, responsive, and creative, and those qualities are reflected in every aspect of the app.",
    author: "ejg52",
  },
  {
    title: "Simple & Effective",
    body: "Finally, a mood app that isn’t overwhelming! The app design is visually pleasing, it’s simple and not crowded or too busy.",
    author: "yell0gs",
  },
  {
    title: "Wow!",
    body: "It’s extremely easy to use and provides invaluable insight, would highly recommend to anyone in need of clarity…",
    author: "1zxhmn",
  },
  {
    title: "Marvellous",
    body: "So helpful and easy to use. I’ve learned so much about my journey through time.",
    author: "Frangogirl",
  },
  {
    title: "Best Mood Tracker I have used",
    body: "It has everything you need and it doesn’t overwhelm you with unnecessary ads or functions.",
    author: "1orrain3",
  },
];
