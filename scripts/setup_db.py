import psycopg

def setup():
    conn = psycopg.connect("postgresql://intervai:intervai_local_only@127.0.0.1:5434/intervai", autocommit=True)
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM pg_database WHERE datname = 'tradesync'")
        if not cur.fetchone():
            cur.execute("CREATE DATABASE tradesync")
            print("Created database 'tradesync'.")
        else:
            print("Database 'tradesync' already exists.")
    conn.close()

    conn2 = psycopg.connect("postgresql://intervai:intervai_local_only@127.0.0.1:5434/tradesync")
    print("Successfully connected to 'tradesync' database!")
    conn2.close()

if __name__ == "__main__":
    setup()
