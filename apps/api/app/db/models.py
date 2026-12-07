from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class User(Base):
    """A ScholarFit account. Passwords are stored only as a scrypt hash.

    Google (OAuth) accounts have no password: ``password_hash`` is None and
    ``auth_provider`` records how the account was created. An account created
    with a password keeps provider "password" even after its owner also
    signs in with Google (the Google identity is linked via ``google_sub``).
    """

    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(200))
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    auth_provider: Mapped[str] = mapped_column(String(20), default="password")
    google_sub: Mapped[str | None] = mapped_column(
        String(255), unique=True, nullable=True
    )
    role: Mapped[str] = mapped_column(String(20), default="student")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_login_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class UserSession(Base):
    """An opaque login session. Only the SHA-256 hash of the token is stored."""

    __tablename__ = "user_sessions"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    user_agent: Mapped[str | None] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class AuditEvent(Base):
    """An append-only record of security-relevant actions.

    The detail payload must never contain passwords, tokens or sensitive
    identity numbers.
    """

    __tablename__ = "audit_events"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    actor_user_id: Mapped[UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    action: Mapped[str] = mapped_column(String(100), index=True)
    entity_type: Mapped[str] = mapped_column(String(50))
    entity_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    detail: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )


class StudentProfile(Base):
    """A student's self-declared profile used as input to the rule engine.

    Privacy rule: no Aadhaar, bank or other sensitive identifiers are stored.
    Values here are claims, not verified proof.
    """

    __tablename__ = "student_profiles"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    full_name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    date_of_birth: Mapped[date] = mapped_column(Date)
    state: Mapped[str] = mapped_column(String(100), default="Karnataka")
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    category: Mapped[str | None] = mapped_column(String(50), nullable=True)
    gender: Mapped[str | None] = mapped_column(String(50), nullable=True)
    annual_family_income: Mapped[int | None] = mapped_column(Integer, nullable=True)
    education_level: Mapped[str | None] = mapped_column(String(100), nullable=True)
    graduation_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Advanced eligibility profile: additive, nullable, optional self-declarations.
    # None means "not answered". No certificates or medical documents are stored.
    domicile_state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    course: Mapped[str | None] = mapped_column(String(100), nullable=True)
    branch: Mapped[str | None] = mapped_column(String(100), nullable=True)
    academic_year: Mapped[str | None] = mapped_column(String(100), nullable=True)
    institution: Mapped[str | None] = mapped_column(String(200), nullable=True)
    marks_cgpa: Mapped[str | None] = mapped_column(String(50), nullable=True)
    income_certificate_available: Mapped[bool | None] = mapped_column(
        Boolean, nullable=True
    )
    parent_guardian_occupation: Mapped[str | None] = mapped_column(
        String(200), nullable=True
    )
    minority_status: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    ews_status: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    pwd_status: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    disability_category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    disability_percentage: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_orphan: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_single_parent: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    single_parent_situation: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    is_single_child: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_only_girl_child: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    parent_widowed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    parent_divorced_separated: Mapped[bool | None] = mapped_column(
        Boolean, nullable=True
    )
    ex_servicemen_family: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    parent_occupation_eligibility: Mapped[str | None] = mapped_column(
        String(200), nullable=True
    )
    special_circumstances: Mapped[str | None] = mapped_column(Text, nullable=True)


class StudentDocument(Base):
    """A student's claim about one document, plus any independent verification.

    ``claimed_available`` is only a self-declaration. ``verified`` is set by an
    explicit admin review. ScholarFit never stores the document file itself and
    never treats a claim as proof.
    """

    __tablename__ = "student_documents"
    __table_args__ = (
        UniqueConstraint(
            "profile_id", "doc_type", name="uq_student_document_profile_type"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    profile_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("student_profiles.id", ondelete="CASCADE"),
        index=True,
    )
    doc_type: Mapped[str] = mapped_column(String(80))
    claimed_available: Mapped[bool] = mapped_column(Boolean, default=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    verified_by: Mapped[str | None] = mapped_column(String(200), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class ClassificationCategory(Base):
    """A taxonomy value for one of the six classification dimensions.

    This is navigational metadata only. It never participates in an
    eligibility decision: rules live in ``ScholarshipRule``.
    """

    __tablename__ = "classification_categories"
    __table_args__ = (
        UniqueConstraint("dimension", "code", name="uq_category_dimension_code"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    dimension: Mapped[str] = mapped_column(String(50))
    code: Mapped[str] = mapped_column(String(80))
    label: Mapped[str] = mapped_column(String(150))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Scholarship(Base):
    """A scholarship record anchored to an official, human-checkable source.

    Records default to ``unverified``. No record is seeded by the application;
    the admin must supply an official URL before a record can be trusted.
    """

    __tablename__ = "scholarships"
    __table_args__ = (UniqueConstraint("slug", name="uq_scholarship_slug"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    title: Mapped[str] = mapped_column(String(300))
    slug: Mapped[str] = mapped_column(String(300), index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    official_url: Mapped[str] = mapped_column(Text)
    source_name: Mapped[str] = mapped_column(String(200))
    source_reference: Mapped[str | None] = mapped_column(String(200), nullable=True)
    application_deadline: Mapped[date | None] = mapped_column(Date, nullable=True)
    deadline_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    verification_status: Mapped[str] = mapped_column(String(30), default="unverified")
    verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    verified_by: Mapped[str | None] = mapped_column(String(200), nullable=True)
    verification_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class ScholarshipClassification(Base):
    """Many-to-many link between scholarships and taxonomy categories."""

    __tablename__ = "scholarship_classifications"

    scholarship_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("scholarships.id", ondelete="CASCADE"), primary_key=True
    )
    category_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("classification_categories.id", ondelete="CASCADE"),
        primary_key=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class ScholarshipRule(Base):
    """A published eligibility criterion, stored as an engine-ready rule.

    Classification categories describe a scholarship; these rules are the
    only data allowed to decide eligibility.
    """

    __tablename__ = "scholarship_rules"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    scholarship_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("scholarships.id", ondelete="CASCADE"), index=True
    )
    field: Mapped[str] = mapped_column(String(100))
    operator: Mapped[str] = mapped_column(String(40))
    value_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    source: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class StudentApplication(Base):
    """A student's own progress record for one scholarship.

    This is self-reported tracking, not an official application status and not
    proof that a student applied. One profile can track a scholarship once.
    """

    __tablename__ = "student_applications"
    __table_args__ = (
        UniqueConstraint(
            "profile_id",
            "scholarship_id",
            name="uq_application_profile_scholarship",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    profile_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("student_profiles.id", ondelete="CASCADE"),
        index=True,
    )
    scholarship_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("scholarships.id", ondelete="CASCADE"),
        index=True,
    )
    status: Mapped[str] = mapped_column(String(30), default="interested")
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    decided_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Notification(Base):
    """A private, in-app reminder for one student profile.

    Reminders are generated from stored application deadlines and readiness
    gaps. A ``(profile_id, kind, reference)`` triple is unique so refreshing is
    idempotent. This is not an official notice and no email is sent here.
    """

    __tablename__ = "notifications"
    __table_args__ = (
        UniqueConstraint(
            "profile_id", "kind", "reference", name="uq_notification_profile_kind_ref"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    profile_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("student_profiles.id", ondelete="CASCADE"),
        index=True,
    )
    kind: Mapped[str] = mapped_column(String(50))
    reference: Mapped[str] = mapped_column(String(100))
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    due_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    read_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    emailed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class NotificationDelivery(Base):
    """One admin-triggered email attempt for an in-app reminder.

    Provider responses are stored without credentials. This log answers "was
    the reminder actually delivered?" without pretending an in-app reminder
    is an official notice.
    """

    __tablename__ = "notification_deliveries"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    notification_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("notifications.id", ondelete="CASCADE"),
        index=True,
    )
    recipient: Mapped[str] = mapped_column(String(320))
    provider: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20))
    subject: Mapped[str] = mapped_column(String(200))
    message_id: Mapped[str | None] = mapped_column(String(200), nullable=True)
    error: Mapped[str | None] = mapped_column(String(500), nullable=True)
    sent_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class ScholarshipCombination(Base):
    """An explicit published rule about holding two scholarships together.

    The pair is stored in a canonical order so the same rule cannot be added
    twice in reverse. Combinability is never inferred from classification
    categories or provider names: ``allowed`` reflects only a published source.
    """

    __tablename__ = "scholarship_combinations"
    __table_args__ = (
        UniqueConstraint(
            "scholarship_a_id",
            "scholarship_b_id",
            name="uq_scholarship_combination_pair",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    scholarship_a_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("scholarships.id", ondelete="CASCADE"),
        index=True,
    )
    scholarship_b_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("scholarships.id", ondelete="CASCADE"),
        index=True,
    )
    allowed: Mapped[bool] = mapped_column(Boolean)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class RenewalRecord(Base):
    """A student's private renewal plan for one awarded scholarship and year.

    This is a planning record only. It never proves that a renewal was filed or
    granted, and it stores no certificates or sensitive identity numbers.
    """

    __tablename__ = "renewal_records"
    __table_args__ = (
        UniqueConstraint(
            "profile_id",
            "scholarship_id",
            "academic_year",
            name="uq_renewal_profile_scholarship_year",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    profile_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("student_profiles.id", ondelete="CASCADE"),
        index=True,
    )
    scholarship_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("scholarships.id", ondelete="CASCADE"),
        index=True,
    )
    academic_year: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="due")
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
