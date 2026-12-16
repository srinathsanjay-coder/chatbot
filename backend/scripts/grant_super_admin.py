"""Server-controlled CLI tool to grant or revoke Super Admin privileges."""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db.session import SessionLocal  # noqa: E402
from app.models.auth import User  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Manage Super Admin privileges securely on the server.")
    parser.add_argument("--email", required=True, help="Email address of an existing registered user.")
    parser.add_argument("--revoke", action="store_true", help="Revoke super admin instead of granting.")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == args.email.strip().lower()).first()
        if user is None:
            print(f"Error: User with email '{args.email}' not found.", file=sys.stderr)
            sys.exit(1)
        user.is_super_admin = not args.revoke
        db.commit()
        state = "REVOKED" if args.revoke else "GRANTED"
        print(f"Super Admin {state} for {user.email} (user_id={user.id})")
    finally:
        db.close()


if __name__ == "__main__":
    main()
