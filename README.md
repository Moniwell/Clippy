# Wallet balance checker

Shows what each of your own crypto wallets holds, from one file of recovery phrases.

1. Download `wallet-balance-checker.html` and open it in your browser. There is nothing to install.
2. Choose your file. Each wallet's balance appears, with a total.
3. Click **Save watch list** and use that file next time. It has only public addresses and keys, so you don't need to bring out your phrases again.

## Your file

Plain text (`.txt`), CSV or vCard (`.vcf`), with up to 25 phrases of 12 to 24 English words. For example:

```
Main: word1 word2 word3 ... word12
Savings: word1 word2 word3 ... word24
```

Phrases with a mistake in them are reported by line number and skipped.

## What it checks

- Bitcoin: all four address types, first account
- Ethereum, Base, Arbitrum, Optimism, Polygon, BNB Chain, Avalanche: the main coin plus USDT and USDC
- Solana: SOL, USDT and USDC

It does **not** see other tokens, NFTs, staked or lent coins, other blockchains, or wallets that use an extra passphrase ("25th word"). "Empty" means empty of the coins above.

## Safety

- Phrases are read in your browser and are never sent, saved or shown. The page can't send or move coins.
- The browser blocks the page from contacting anything but the balance and price services listed at the top of the file. Those services do see your public addresses and IP address, and could link the addresses together.
- A plain file of recovery phrases is dangerous to keep: anyone who gets it can take everything. Don't email it, put it in cloud storage or paste it into a chat. Once you have a watch list, delete the file and keep the phrases offline.
- Only use a copy of the page that you got from this repository.

## Changing it

`npm install`, `npm test`, then `npm run build` to regenerate the HTML file. Source is in `src/`.
