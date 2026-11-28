-- Collectors can be paid on M-Pesa, Airtel Money, a bank account or a debit card. Only the last 4 digits are kept.
alter table collectors drop constraint if exists collectors_payout_method_check;
alter table collectors add constraint collectors_payout_method_check check (payout_method in ('mpesa', 'airtel', 'bank', 'card'));
alter table collectors add column if not exists card_brand text;
