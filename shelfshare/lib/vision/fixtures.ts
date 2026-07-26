/**
 * Fixture book catalog for the offline mock recognizer — seeded, fittingly,
 * with the technical library this very repo curates. Lets the whole app be
 * demoed and tested with zero network access and no API key.
 */
export interface FixtureBook {
  title: string;
  author: string;
}

export const FIXTURE_BOOKS: FixtureBook[] = [
  { title: "Effective Python", author: "Brett Slatkin" },
  { title: "Grokking Algorithms", author: "Aditya Bhargava" },
  { title: "Cracking the Coding Interview", author: "Gayle Laakmann McDowell" },
  { title: "Introduction to Algorithms", author: "Cormen, Leiserson, Rivest & Stein" },
  { title: "The Structure and Interpretation of Computer Programs", author: "Abelson & Sussman" },
  { title: "Artificial Intelligence: A Modern Approach", author: "Russell & Norvig" },
  { title: "Hands-On Machine Learning", author: "Aurélien Géron" },
  { title: "The Elements of Statistical Learning", author: "Hastie, Tibshirani & Friedman" },
  { title: "Flask Web Development", author: "Miguel Grinberg" },
  { title: "JavaScript: The Definitive Guide", author: "David Flanagan" },
  { title: "SQL Cookbook", author: "Anthony Molinaro" },
  { title: "How Linux Works", author: "Brian Ward" },
  { title: "Learn Python 3 the Hard Way", author: "Zed Shaw" },
  { title: "Doing Math with Python", author: "Amit Saha" },
  { title: "Understanding Digital Signal Processing", author: "Richard G. Lyons" },
  { title: "Elements of Information Theory", author: "Cover & Thomas" },
  { title: "Mathematical Statistics and Data Analysis", author: "John A. Rice" },
  { title: "Introduction to Mathematical Statistics", author: "Hogg, McKean & Craig" },
  { title: "The Princeton Companion to Mathematics", author: "Timothy Gowers (ed.)" },
  { title: "Zero to Deep Learning", author: "Francesco Mosconi" },
  { title: "Internet Routing Architectures", author: "Sam Halabi" },
  { title: "Mastering Python Regular Expressions", author: "Félix López" },
  { title: "Unix for Poets", author: "Kenneth Ward Church" },
  { title: "Code: The Hidden Language of Computer Hardware and Software", author: "Charles Petzold" },
];
