# 🌈 Happy Steps Learning

### An Open-Source Initiative for Affordable and Accessible Education

Happy Steps Learning is a community-driven education initiative focused on making affordable learning support accessible to children from Nursery to Class 5.

The project aims to support families who face financial or other barriers to accessing educational opportunities. It also promotes girls' education and aims to create more inclusive learning opportunities.

We believe every child deserves the opportunity to learn, grow and build a better future.

**This project is under active development, and contributions from the open-source community are welcome!**

---

## 💡 Project Vision

Our vision is to build an accessible, secure and user-friendly online learning platform that connects parents and guardians with affordable educational support.

Long-term goals include:

- Making learning support more accessible to children.
- Supporting families with limited financial resources.
- Encouraging girls to continue their education.
- Providing affordable online tutoring opportunities.
- Exploring bilingual AI-powered learning assistance in English and Hindi.
- Building an inclusive education community through collaboration.

## 🚀 Features

### Currently implemented

- Responsive public homepage.
- Parent/guardian registration and authentication.
- Tutor/administrator authentication.
- Parent-managed child profiles.
- Human tutoring enquiries.
- Parent–tutor messaging associated with tutoring enquiries.
- Tutor dashboard for reviewing requests.
- Tutoring request status management.
- External HTTPS meeting-link support.
- Free or reduced-fee learning-support requests.
- Learning-support request management.
- Email notification functionality through Resend, subject to configuration and sender restrictions.
- Sample mathematics learning activity.

### Planned features

The following features are ideas for future development and are not currently available as completed services:

- Bilingual AI learning assistant (English and Hindi).
- Interactive learning activities and quizzes.
- Learning progress tracking.
- Improved parent dashboard.
- Additional accessibility features.
- Secure and scalable database infrastructure.
- More automated testing and monitoring.
- Improved deployment and production infrastructure.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| HTML | Website structure |
| CSS | Styling and responsive design |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Express.js | Server and API development |
| SQLite | Local database |
| bcryptjs | Password hashing |
| Express Session | Session management |
| Resend | Email notifications |

## 📂 Project Structure

```text
happy-steps-learning/
│
├── public/
│   └── index.html
│
├── server.js
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
├── README.md
└── render.yaml
```

The local application creates a `data/` directory for its SQLite databases and session storage. These files are intentionally excluded from the public repository.

## 💻 Getting Started

Follow these instructions to run the project locally.

### 1. Prerequisites

Install:

- Node.js 20 or newer.
- npm (included with Node.js).
- Git.
- Visual Studio Code (recommended).

Download Node.js: https://nodejs.org/

### 2. Clone the repository

```bash
git clone https://github.com/SwetaKumari7/happy-steps-learning.git
```

Navigate into the project:

```bash
cd happy-steps-learning
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure the following values:

```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=replace-with-a-unique-secret-at-least-32-characters-long
ADMIN_NAME=Happy Steps Tutor
ADMIN_EMAIL=your-admin-email@example.com
ADMIN_PASSWORD=replace-with-a-strong-password
APP_ORIGIN=http://localhost:3000
```

Use your own private values.

Never commit `.env` to GitHub.

### 5. Start the application

```bash
npm start
```

Open your browser:

http://localhost:3000

The application should now be running locally.

### 6. Test the application

- Register a parent/guardian test account.
- Sign in as a parent.
- Add a sample child profile using fictional information.
- Submit a tutoring request.
- Sign out.
- Sign in using the administrator credentials configured in `.env`.
- Review and manage the submitted requests.

To stop the server, press `Ctrl + C` in the terminal.

## 📧 Email Notifications

The application supports email notifications through Resend.

Email functionality requires valid configuration and an authorized sender.

### Configuration

1. Create an account at https://resend.com/
2. Generate an API key.
3. Configure the following variables in your private `.env` file:

```env
ADMIN_NOTIFICATION_EMAIL=your-admin-email@example.com
RESEND_API_KEY=re_your_real_api_key_here
RESEND_FROM_EMAIL="Happy Steps Learning <onboarding@resend.dev>"
```

4. Replace the example values with your actual configuration.
5. Restart the application.

**Important:**

- Never publish your API key.
- Never put private email credentials in frontend JavaScript.
- Resend's default test sender has recipient restrictions.
- Verify a domain you control if you need to send emails to other recipients.
- Email delivery failures should be checked in the server logs
