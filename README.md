# coinflig

A React and Express coin-flip game. The five seeded players play against a server-generated system flip using a fixed 10-point bet.

## Local setup

1. In `backend`, create a private `.env` with `PORT`, `MONGO_URI` (database name `coinflip`), `JWT_SECRET`, `SEED_PASSWORD`, and `CLIENT_URL=http://localhost:5173`.
2. Run `npm install`, `npm run seed`, and `npm run dev` in `backend`.
3. Run `npm install` and `npm run dev` in `frontend`.
4. Open `http://localhost:5173` and choose one of the seeded accounts. Local development offers passwordless sign-in; public deployments require the seeded account password.

Players start with 100 points. A win adds 10 points and a loss removes 10. When the balance is below the bet, the player can refill to 100. The system has unlimited coins and is not included in the leaderboard.

Never commit `.env` files or publish database credentials. For a public deployment, set `NODE_ENV=production`, allow only the backend server IP in Atlas Network Access, and set `CLIENT_URL` to the deployed frontend origin.
