# Security Specification — দুধের খাতা (Google Auth & Household Join-Code Model)

## 1. Data Invariants
1. **Verified Google Sign-In Only**: Every operation requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Master Gate Membership**: Every document under `/households/{householdId}/...` requires `exists(/databases/$(database)/documents/households/$(householdId)/members/$(request.auth.uid))`. Removing a member document immediately revokes all access.
3. **No-Guessing Join Codes**: `/joinCodes/{code}` strictly forbids `list` (`allow list: if false;`), allowing `get` only for exact 6-digit codes.
4. **Trustless Join Verification**: Creating a member document without being the household creator requires `incoming().role == 'member'` AND an active `/joinCodes/{code}` document whose `householdId` matches the target household.
5. **Admin-Only Governance**: Only a household's admin (`get(.../members/$(uid)).data.role == 'admin'`) can change `pricePerLiter`, regenerate/disable join codes, remove members, or delete customers.
6. **Atomic Counters & Historic Price Lock**: `/households/{householdId}/counters/customers` increments strictly by `+1`; transactions lock `pricePerLiter` and `amount` at creation and require `existsAfter` on the customer.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: Request listing `/households/hh_1/customers` without auth -> `PERMISSION_DENIED`.
2. **Join Code Enumeration**: Signed-in user attempting `list` on `/joinCodes` -> `PERMISSION_DENIED`.
3. **Invalid Join Code Self-Add**: User attempting to create `/households/hh_1/members/{uid}` with a bogus `joinedWithCode: '000000'` -> `PERMISSION_DENIED`.
4. **Cross-Household Code Reuse**: User attempting to join `hh_2` using a valid code belonging to `hh_1` -> `PERMISSION_DENIED`.
5. **Self-Assigned Admin on Join**: User joining via valid code with `role: 'admin'` -> `PERMISSION_DENIED`.
6. **Member Price Tampering**: Non-admin member attempting to update `settings/pricing` -> `PERMISSION_DENIED`.
7. **Member Deletes Customer**: Non-admin member attempting to delete `/households/hh_1/customers/cust_1` -> `PERMISSION_DENIED`.
8. **Member Removes Another Member**: Non-admin member attempting to delete `/households/hh_1/members/uid_2` -> `PERMISSION_DENIED`.
9. **Member Creates Join Code**: Non-admin member attempting to create `/joinCodes/123456` -> `PERMISSION_DENIED`.
10. **Removed Member Reads Data**: User whose `members/{uid}` doc was deleted attempting to read `customers` -> `PERMISSION_DENIED`.
11. **Identity Spoofing on Sale**: Member `uid_2` creating a transaction with `soldByUid: 'uid_1'` -> `PERMISSION_DENIED`.
12. **Shadow Field / Oversized Photo**: Creating a customer with `isVerified: true` or `photoDataUrl` > 60KB -> `PERMISSION_DENIED`.
