# PokeVault

![The overview page, with demo cards and prices](docs/screenshot.jpg)

I made PokeVault to keep track of Pokemon cards and what they're worth.

You can search for a card, see its market price, and save it to a binder. Each binder shows its total value, and you can share one with a link. There's a watchlist where you set the price you want to pay, and a page that compares what you spent on packs to what you actually pulled.

Once a day a job saves the price of every card people are tracking. The watchlist uses that to show a price chart for each card and how much it moved over 7 and 30 days. If a card drops to your target price, you get an alert in the app.

I built the backend with Python and FastAPI, and it saves everything in a Postgres database. I used Pandas for the price changes. I built the frontend with React. The card data and prices come from the PokéWallet API.

Live site: https://pocket-dex-alpha.vercel.app
