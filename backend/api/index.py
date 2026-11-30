import sys
from pathlib import Path

# Add backend directory to sys.path so tradesync package is discoverable
backend_dir = Path(__file__).resolve().parents[1]
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from tradesync.main import app

__all__ = ["app"]
