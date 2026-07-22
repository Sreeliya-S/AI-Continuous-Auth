import pytest
from datetime import timedelta
from app.utils.security import (
    hash_password,
    verify_password,
    hash_answer,
    verify_answer,
    create_access_token,
    decode_access_token,
)


class TestPasswordHashing:
    def test_hash_and_verify_password(self):
        password = "SecureP@ss123"
        hashed = hash_password(password)
        assert hashed != password
        assert verify_password(password, hashed) is True

    def test_wrong_password_fails(self):
        password = "SecureP@ss123"
        hashed = hash_password(password)
        assert verify_password("WrongPassword", hashed) is False

    def test_different_hashes_for_same_password(self):
        password = "SecureP@ss123"
        hash1 = hash_password(password)
        hash2 = hash_password(password)
        assert hash1 != hash2
        assert verify_password(password, hash1) is True
        assert verify_password(password, hash2) is True

    def test_empty_password(self):
        password = ""
        hashed = hash_password(password)
        assert verify_password(password, hashed) is True

    def test_long_password(self):
        password = "A" * 1000
        hashed = hash_password(password)
        assert verify_password(password, hashed) is True


class TestAnswerHashing:
    def test_hash_and_verify_answer(self):
        answer = "Fluffy"
        hashed = hash_answer(answer)
        assert verify_answer(answer, hashed) is True

    def test_answer_normalization(self):
        hashed1 = hash_answer("Fluffy")
        hashed2 = hash_answer("fluffy")
        hashed3 = hash_answer("  Fluffy  ")
        assert hashed1 == hashed2 == hashed3

    def test_wrong_answer_fails(self):
        answer = "Fluffy"
        hashed = hash_answer(answer)
        assert verify_answer("Rex", hashed) is False

    def test_empty_answer(self):
        answer = ""
        hashed = hash_answer(answer)
        assert verify_answer(answer, hashed) is True


class TestJWT:
    def test_create_access_token(self):
        data = {"user_id": 1, "email": "test@example.com"}
        token = create_access_token(data)
        assert isinstance(token, str)
        assert len(token) > 0

    def test_decode_access_token(self):
        data = {"user_id": 1, "email": "test@example.com"}
        token = create_access_token(data)
        payload = decode_access_token(token)
        assert payload is not None
        assert payload["user_id"] == 1
        assert payload["email"] == "test@example.com"

    def test_decode_invalid_token(self):
        payload = decode_access_token("invalid.token.here")
        assert payload is None

    def test_token_with_expiry(self):
        data = {"user_id": 42}
        expires = timedelta(minutes=30)
        token = create_access_token(data, expires)
        payload = decode_access_token(token)
        assert payload is not None
        assert payload["user_id"] == 42

    def test_token_with_custom_data(self):
        data = {"user_id": 99, "role": "admin", "email": "admin@test.com"}
        token = create_access_token(data)
        payload = decode_access_token(token)
        assert payload["user_id"] == 99
        assert payload["role"] == "admin"
        assert payload["email"] == "admin@test.com"
