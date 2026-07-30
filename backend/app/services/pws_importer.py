import json
import os
import glob
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models import (
    PwsAccount, PwsOpportunity, PwsSyncLog,
    Customer, CustomerGrade, Contact, ContactType,
    Opportunity, OpportunityStage, OpportunitySource,
)


async def import_pws_data(db: AsyncSession, data_path: str) -> PwsSyncLog:
    log = PwsSyncLog(sync_type="full", started_at=datetime.now(timezone.utc))
    db.add(log)
    await db.flush()

    errors = []

    # Import accounts
    account_files = sorted(glob.glob(os.path.join(data_path, "accounts", "chunk_*.jsonl")))
    for fpath in account_files:
        with open(fpath, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    rec = json.loads(line)
                    csn = rec.get("csn", "")
                    if not csn:
                        continue

                    existing = (await db.execute(
                        select(PwsAccount).where(PwsAccount.csn == csn)
                    )).scalar_one_or_none()

                    if existing:
                        _update_pws_account(existing, rec)
                        log.accounts_updated += 1
                    else:
                        acct = _create_pws_account(rec)
                        db.add(acct)
                        log.accounts_created += 1

                        # Auto-create CRM Customer if not matched
                        customer = await _find_or_create_customer(db, rec)
                        if customer:
                            await db.flush()
                            if existing:
                                existing.customer_id = customer.id
                            else:
                                acct.customer_id = customer.id

                except Exception as e:
                    errors.append(f"Account error ({fpath}): {str(e)}")

    await db.flush()

    # Import opportunities
    opp_file = os.path.join(data_path, "opportunities", "opportunities.jsonl")
    if os.path.exists(opp_file):
        with open(opp_file, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    rec = json.loads(line)
                    opp_num = rec.get("oppNum", "")
                    if not opp_num:
                        continue

                    existing = (await db.execute(
                        select(PwsOpportunity).where(PwsOpportunity.opp_num == opp_num)
                    )).scalar_one_or_none()

                    if existing:
                        _update_pws_opportunity(existing, rec)
                        log.opportunities_updated += 1
                    else:
                        opp = _create_pws_opportunity(rec)
                        db.add(opp)
                        log.opportunities_created += 1

                        # Auto-create CRM Opportunity
                        pws_acct = (await db.execute(
                            select(PwsAccount).where(PwsAccount.csn == rec.get("csn", ""))
                        )).scalar_one_or_none()
                        if pws_acct and pws_acct.customer_id:
                            crm_opp = _create_crm_opportunity(rec, pws_acct.customer_id)
                            db.add(crm_opp)
                            await db.flush()
                            opp.opportunity_id = crm_opp.id

                        # Auto-create Contact from contract manager
                        if pws_acct and pws_acct.customer_id and rec.get("contractMgrEmail"):
                            await _create_contact_if_new(db, pws_acct.customer_id, rec)

                except Exception as e:
                    errors.append(f"Opportunity error: {str(e)}")

    log.finished_at = datetime.now(timezone.utc)
    log.error_log = "\n".join(errors) if errors else None
    await db.commit()
    return log


def _create_pws_account(rec: dict) -> PwsAccount:
    return PwsAccount(
        csn=rec.get("csn", ""),
        name=rec.get("name", ""),
        website=rec.get("website", ""),
        industry_group=rec.get("industryGroup", ""),
        industry_segment=rec.get("industrySegment", ""),
        segment=rec.get("segment", ""),
        state_province=rec.get("stateProvince", ""),
        county=rec.get("county", ""),
        city=rec.get("city", ""),
        postal=rec.get("postal", ""),
        phone_number=rec.get("phoneNumber", ""),
        status=rec.get("status", "Active"),
        active_seats=int(rec.get("activeSeats", 0) or 0),
        seats_purchased=int(rec.get("seatsPurchased", 0) or 0),
        users_assigned=int(rec.get("usersAssigned", 0) or 0),
        seats_in_use=int(rec.get("seatsInUse", 0) or 0),
        active_subscription_count=int(rec.get("activeSubscriptionCount", 0) or 0),
        subscription_count=int(rec.get("subscriptionCount", 0) or 0),
        total_contracts=int(rec.get("totalContracts", 0) or 0),
        basis_date=rec.get("basisDate", ""),
        renewal_counter=int(rec.get("renewalCounter", 0) or 0),
        risk_category=int(rec.get("riskCategory", 0) or 0),
        owner=rec.get("owner", ""),
        cs_metrics=rec.get("csMetrics", ""),
        sales_metrics=rec.get("salesMetrics", ""),
        coverage=rec.get("coverage", ""),
        assigned_rate=int(rec.get("assignedRate", 0) or 0),
        note=rec.get("note", ""),
        subs_text=rec.get("subsText", ""),
        raw_data=rec,
    )


def _update_pws_account(acct: PwsAccount, rec: dict):
    acct.name = rec.get("name", acct.name)
    acct.active_seats = int(rec.get("activeSeats", 0) or 0)
    acct.seats_purchased = int(rec.get("seatsPurchased", 0) or 0)
    acct.seats_in_use = int(rec.get("seatsInUse", 0) or 0)
    acct.renewal_counter = int(rec.get("renewalCounter", 0) or 0)
    acct.risk_category = int(rec.get("riskCategory", 0) or 0)
    acct.owner = rec.get("owner", acct.owner)
    acct.basis_date = rec.get("basisDate", acct.basis_date)
    acct.raw_data = rec
    acct.synced_at = datetime.now(timezone.utc)


def _create_pws_opportunity(rec: dict) -> PwsOpportunity:
    return PwsOpportunity(
        opp_num=rec.get("oppNum", ""),
        csn=rec.get("csn", ""),
        company_name=rec.get("companyName", ""),
        city=rec.get("city", ""),
        country=rec.get("country", ""),
        status=rec.get("status", ""),
        opportunity_type=rec.get("opportunityType", ""),
        end_date=rec.get("endDate", ""),
        total_qty=int(rec.get("totalQty", 0) or 0),
        renewed_qty=int(rec.get("renewedQty", 0) or 0),
        contract_type=rec.get("contractType", ""),
        contract_term=rec.get("contractTerm", ""),
        contract_number=rec.get("contractNumber", ""),
        contract_mgr_name=rec.get("contractMgrName", ""),
        contract_mgr_email=rec.get("contractMgrEmail", ""),
        contract_mgr_phone=rec.get("contractMgrPhone", ""),
        owner=rec.get("owner", ""),
        min_rhs=rec.get("minRHS", ""),
        last_modified=rec.get("lastModified", ""),
        note=rec.get("note", ""),
        raw_data=rec,
    )


def _update_pws_opportunity(opp: PwsOpportunity, rec: dict):
    opp.total_qty = int(rec.get("totalQty", 0) or 0)
    opp.renewed_qty = int(rec.get("renewedQty", 0) or 0)
    opp.status = rec.get("status", opp.status)
    opp.end_date = rec.get("endDate", opp.end_date)
    opp.raw_data = rec
    opp.synced_at = datetime.now(timezone.utc)


def _industry_to_korean(code: str) -> str:
    mapping = {
        "MFG": "제조업",
        "AEC": "건설/건축",
        "OTH": "기타",
        "M&E": "기계/전기",
        "EDU": "교육",
    }
    return mapping.get(code, code or "기타")


async def _find_or_create_customer(db: AsyncSession, rec: dict) -> Customer:
    name = rec.get("name", "").strip()
    if not name:
        return None

    existing = (await db.execute(
        select(Customer).where(Customer.name == name)
    )).scalar_one_or_none()

    if existing:
        return existing

    grade = CustomerGrade.잠재
    segment = rec.get("segment", "")
    if segment == "Enterprise Account":
        grade = CustomerGrade.VIP
    elif segment == "Regional Account":
        grade = CustomerGrade.일반

    customer = Customer(
        name=name,
        industry=_industry_to_korean(rec.get("industryGroup", "")),
        grade=grade,
        phone=rec.get("phoneNumber", ""),
        website=rec.get("website", ""),
        address=" ".join(filter(None, [rec.get("county", ""), rec.get("city", "")])),
        notes=f"PWS CSN: {rec.get('csn', '')} | 담당: {rec.get('owner', '')}",
    )
    db.add(customer)
    await db.flush()
    return customer


def _create_crm_opportunity(rec: dict, customer_id: int) -> Opportunity:
    risk = 0
    pws_acct_risk = 0  # Will be determined by parent account if available

    stage = OpportunityStage.renewal
    title = f"[PWS 갱신] {rec.get('companyName', '')} - {rec.get('contractNumber', '')}"

    return Opportunity(
        customer_id=customer_id,
        title=title,
        description=f"갱신 시트: {rec.get('totalQty', 0)} | 만료일: {rec.get('endDate', '')} | 최소갱신율: {rec.get('minRHS', '')}",
        stage=stage,
        amount=0,
        source=OpportunitySource.pws_import,
        competitor_info=None,
        notes=f"PWS OppNum: {rec.get('oppNum', '')} | 계약담당: {rec.get('contractMgrName', '')}",
    )


async def _create_contact_if_new(db: AsyncSession, customer_id: int, rec: dict):
    email = rec.get("contractMgrEmail", "")
    if not email:
        return

    existing = (await db.execute(
        select(Contact).where(Contact.customer_id == customer_id, Contact.email == email)
    )).scalar_one_or_none()

    if existing:
        return

    name = rec.get("contractMgrName", "")
    contact = Contact(
        customer_id=customer_id,
        name=name,
        email=email,
        phone=rec.get("contractMgrPhone", ""),
        contact_type=ContactType.계약,
        is_primary=False,
    )
    db.add(contact)
