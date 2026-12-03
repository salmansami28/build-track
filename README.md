# BuildTrack

BuildTrack helps small construction teams keep project details, task progress, and day-to-day expenses together.

## Run locally

```bash
npm install
npx expo start
```

The app uses Firebase Authentication (email and password), Cloud Firestore, and Cloud Storage for project work orders. Its Firebase project configuration is in `src/firebase/firebase.ts`.

## Firebase setup

1. In the Firebase console for the configured project, enable **Authentication → Email/Password**.
2. Create or enable a **Cloud Firestore** database and **Cloud Storage** bucket.
3. Select the Firebase project in the Firebase CLI, then deploy the included owner-scoped rules:

   ```bash
   firebase deploy --only firestore:rules,storage
   ```

Accounts are stored in Firebase Authentication. Each account's profile, projects, project tasks, and expenses are stored under `users/{uid}` in Firestore. Work order files are stored under each user's project path in Cloud Storage. The deployed rules restrict each account to its own data.
