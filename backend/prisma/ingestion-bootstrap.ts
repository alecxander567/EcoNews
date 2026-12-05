/**
 * CLI bootstrap exception: environment validation requires a positive PORT even
 * though the ingestion command never starts a server. This module is imported
 * before any module that loads `config/env`, so an exported `PORT=0` cannot
 * abort the run.
 */
if (!process.env.PORT || Number(process.env.PORT) <= 0) {
  process.env.PORT = '3000';
}

export {};
