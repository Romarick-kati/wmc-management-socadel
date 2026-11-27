# Who does what (one login, one responsibility table)

## The principle

The **WMC Operator** performs every step of the process by default. The application does not need other accounts for that.

The **administrator** decides, in *Settings → Responsibilities per step*, whether another profile takes over a step:
- tick the profile(s) that may perform a step, then save;
- if no profile is ticked, the WMC Operator performs the step;
- once a step is handed to a profile, the operator is refused on that step (the server enforces it), and the profile can perform it.

## Accounts that exist for the presentation

| Account | Default power (before any delegation) |
|---|---|
| Operator — operateur@socadel.local | Every step of the process; sees every screen |
| Administrator — admin@socadel.local | Settings (rules, responsibilities), trash, database view. No operational step. |
| Supervisor, team leader, technician, network manager | Nothing operational by default. Each can receive steps through the administrator's delegation. |

All accounts can **see** the operational screens; what they can **do** is decided by the table above.

Passwords for the demonstration: change them before any real use.
