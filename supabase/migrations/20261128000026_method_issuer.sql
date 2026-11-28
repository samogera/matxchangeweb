-- The bank that issued a card (Visa or Mastercard is the network, kept in provider).
alter table payment_methods add column if not exists issuer text;
