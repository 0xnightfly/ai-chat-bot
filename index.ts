import { Telegraf, Markup } from 'telegraf';
import * as dotenv from 'dotenv';
import { Context } from 'telegraf';

// Load environment variables
dotenv.config();

// Bot token from BotFather
const token = process.env.TELEGRAM_BOT_TOKEN || '';
if (!token) throw new Error('TELEGRAM_BOT_TOKEN must be provided!');

// Initialize Telegram bot
const bot = new Telegraf(token);

// Define the Quiz Question structure
interface QuizQuestion {
  id: string;
  question: string;
  options: {
    a: string;
    b: string;
    c: string;
    d: string;
  };
  correctAnswer: 'a' | 'b' | 'c' | 'd';
  explanation?: string;
  year?: number;
}

// Sample quiz database
const quizDatabase: QuizQuestion[] = [
  {
    id: "q1",
    question: "What is the instrument which helps in measuring the magnitude of an earthquake?",
    options: {
      a: "Mercalli scale",
      b: "Seismograph",
      c: "Richter scale",
      d: "None of the above"
    },
    correctAnswer: "c",
    explanation: "The Richter scale is used to measure the magnitude of earthquakes.",
    year: 2020
  },
  {
    id: "q2",
    question: "Which of the following article is associated with the \"Right to Education\"?",
    options: {
      a: "Article 21A",
      b: "Article 29",
      c: "Article 32",
      d: "Article 226"
    },
    correctAnswer: "a",
    explanation: "Article 21A of the Indian Constitution guarantees the Right to Education.",
    year: 2021
  },
  {
    id: "q3",
    question: "Which port is said to be developed as the first Green port of India?",
    options: {
      a: "Deendayal Port",
      b: "Paradip",
      c: "Port Blair",
      d: "Haldia port"
    },
    correctAnswer: "d",
    explanation: "Haldia port is developed as the first Green port of India.",
    year: 2022
  },
  {
    id: "q4",
    question: "Which algae is referred to as space algae?",
    options: {
      a: "Acetabularia",
      b: "Gracilaria",
      c: "Chlorella Vulgaris",
      d: "Belonia"
    },
    correctAnswer: "c",
    explanation: "Chlorella Vulgaris is known as space algae because it's used in bioregenerative life support systems in space.",
    year: 2023
  },
  {
    id: "q5",
    question: "What is the name of the island that is located between India and Sri Lanka?",
    options: {
      a: "Majuli",
      b: "Kachchatheevu",
      c: "Chora",
      d: "Munroe"
    },
    correctAnswer: "b",
    explanation: "Kachchatheevu is an island located between India and Sri Lanka.",
    year: 2023
  }
];

// Store active quiz sessions
interface UserSession {
  currentQuestionIndex: number;
  score: number;
  totalQuestions: number;
  questionsAsked: Set<string>;
}

const userSessions = new Map<number, UserSession>();

// Command handlers
bot.start((ctx) => {
  ctx.reply(
    'Welcome to the Quiz Bot! Test your knowledge with our multiple-choice questions.',
    Markup.inlineKeyboard([
      Markup.button.callback('Start Quiz', 'start_quiz'),
      Markup.button.callback('Help', 'help')
    ])
  );
});

bot.help((ctx) => {
  ctx.reply(
    'How to use this Quiz Bot:\n\n' +
    '1. Click "Start Quiz" to begin\n' +
    '2. Answer each question by clicking on the options\n' +
    '3. You\'ll get immediate feedback on whether your answer is correct\n' +
    '4. At the end, you\'ll see your total score\n\n' +
    'Commands:\n' +
    '/start - Start the bot\n' +
    '/help - Show this help message\n' +
    '/quiz - Start a new quiz'
  );
});

// Handle callback queries
bot.action('start_quiz', (ctx) => startQuiz(ctx));
bot.action('help', (ctx) => {
  ctx.answerCbQuery();
  ctx.reply(
    'How to use this Quiz Bot:\n\n' +
    '1. Click "Start Quiz" to begin\n' +
    '2. Answer each question by clicking on the options\n' +
    '3. You\'ll get immediate feedback on whether your answer is correct\n' +
    '4. At the end, you\'ll see your total score'
  );
});

// Add quiz command
bot.command('quiz', (ctx) => startQuiz(ctx));

// Function to start a new quiz
function startQuiz(ctx: Context) {
  if ('callback_query' in ctx.update) {
    ctx.answerCbQuery();
  }
  
  const userId = ctx.from?.id;
  if (!userId) return;
  
  // Initialize new session
  userSessions.set(userId, {
    currentQuestionIndex: 0,
    score: 0,
    totalQuestions: Math.min(5, quizDatabase.length), // Limit to 5 questions or less
    questionsAsked: new Set()
  });
  
  // Send first question
  sendNextQuestion(ctx, userId);
}

// Function to send the next question
function sendNextQuestion(ctx: Context, userId: number) {
  const session = userSessions.get(userId);
  if (!session) return;
  
  if (session.currentQuestionIndex >= session.totalQuestions) {
    // Quiz completed
    ctx.reply(
      `Quiz completed!\n\nYour final score: ${session.score}/${session.totalQuestions}`,
      Markup.inlineKeyboard([
        Markup.button.callback('Start New Quiz', 'start_quiz')
      ])
    );
    userSessions.delete(userId);
    return;
  }
  
  // Get a random question that hasn't been asked yet
  let availableQuestions = quizDatabase.filter(q => !session.questionsAsked.has(q.id));
  if (availableQuestions.length === 0) {
    // If all questions have been asked, reset
    session.questionsAsked.clear();
    availableQuestions = quizDatabase;
  }
  
  const randomIndex = Math.floor(Math.random() * availableQuestions.length);
  const question = availableQuestions[randomIndex];
  session.questionsAsked.add(question.id);
  
  // Format the question
  const questionText = `Question ${session.currentQuestionIndex + 1}/${session.totalQuestions}:\n\n${question.question}\n\n` +
    `a) ${question.options.a}\n` +
    `b) ${question.options.b}\n` +
    `c) ${question.options.c}\n` +
    `d) ${question.options.d}`;
  
  // Send the question with inline keyboard
  ctx.reply(
    questionText,
    Markup.inlineKeyboard([
      [
        Markup.button.callback('A', `answer_${question.id}_a`),
        Markup.button.callback('B', `answer_${question.id}_b`)
      ],
      [
        Markup.button.callback('C', `answer_${question.id}_c`),
        Markup.button.callback('D', `answer_${question.id}_d`)
      ]
    ])
  );
}

// Process answer actions
bot.action(/answer_(.+)_([a-d])/, (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) return;
  
  const session = userSessions.get(userId);
  if (!session) return;
  
  ctx.answerCbQuery();
  
  const match = ctx.match;
  const questionId = match[1];
  const userAnswer = match[2];
  
  const question = quizDatabase.find(q => q.id === questionId);
  if (!question) return;
  
  const isCorrect = userAnswer === question.correctAnswer;
  
  if (isCorrect) {
    session.score++;
    ctx.reply(
      `✅ Correct! ${question.explanation || ''}\n` +
      (question.year ? `This question was from the year ${question.year}.` : '')
    );
  } else {
    ctx.reply(
      `❌ Incorrect. The correct answer is ${question.correctAnswer.toUpperCase()}.\n` +
      `${question.explanation || ''}\n` +
      (question.year ? `This question was from the year ${question.year}.` : '')
    );
  }
  
  // Move to next question
  session.currentQuestionIndex++;
  setTimeout(() => sendNextQuestion(ctx, userId), 2000); // Wait 2 seconds before next question
});

// Handle regular messages - offer to start quiz
bot.on('text', (ctx) => {
  // Parse text to see if it looks like a quiz question and answer
  const text = ctx.message.text;
  
  if (text.includes('?') && (text.includes('a)') || text.includes('A)')) &&
      (text.includes('Answer:') || text.includes('ANSWER:'))) {
    // This looks like a quiz question
    ctx.reply(
      "It looks like you're sharing a quiz question. Would you like to add it to the database or start a quiz?",
      Markup.inlineKeyboard([
        Markup.button.callback('Start Quiz', 'start_quiz'),
        // In a real implementation, you'd add an option to parse and add the new question
      ])
    );
  } else {
    ctx.reply(
      "Welcome to the Quiz Bot! Would you like to start a quiz?",
      Markup.inlineKeyboard([
        Markup.button.callback('Start Quiz', 'start_quiz'),
        Markup.button.callback('Help', 'help')
      ])
    );
  }
});

// Launch the bot
bot.launch()
  .then(() => {
    console.log('Quiz Bot started successfully!');
  })
  .catch((err) => {
    console.error('Failed to start bot:', err);
  });

// Enable graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));