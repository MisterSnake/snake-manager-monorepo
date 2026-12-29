# graphic-generation-service Specification

## Purpose

How the API generates graphics with a language model: where its secret and settings live, what it does when something fails, what it accepts from a caller and what it records.

## Requirements

### Requirement: Secret in Key Vault
In production the key of the language model SHALL be stored in Azure Key Vault and read with the API's managed identity. It MUST NOT be in the repository, the image, the deployment parameters, the logs or any response.

#### Scenario: Key replaced
- **WHEN** a new version of the key is stored in the vault
- **THEN** the API uses it without a new deployment

#### Scenario: Without a key
- **WHEN** the API runs without a key, as in local development
- **THEN** generation is not available and every other route works

### Requirement: Settings without a deployment
The model, its effort, the daily limit and whether generation is on SHALL be read from Azure App Configuration, and a change there MUST apply within 5 minutes without a deployment. In local development they come from environment variables.

#### Scenario: Another model
- **WHEN** the model is changed in App Configuration
- **THEN** within 5 minutes new generations use it

#### Scenario: Switching off
- **WHEN** generation is switched off
- **THEN** within 5 minutes new requests are refused as not available, and those in progress end

### Requirement: Settings store not available
When App Configuration does not answer, the API SHALL keep the last values read. If it has never read them, generation MUST be off. A value that is not valid MUST be ignored and logged.

#### Scenario: Failure after starting
- **WHEN** the store stops answering while the API runs
- **THEN** generations go on with the last values

#### Scenario: Failure when starting
- **WHEN** the API starts and cannot read the store
- **THEN** generation is not available until it can

### Requirement: Generation in the background
A request SHALL be answered at once with an identifier, and its result read afterwards. Only its owner MUST be able to read it. A generation that does not end in 10 minutes MUST be reported as not served.

#### Scenario: Long generation
- **WHEN** a generation takes 5 minutes
- **THEN** its result can be read when it ends

#### Scenario: API restarted
- **WHEN** the API restarts during a generation
- **THEN** the generation is reported as not served and given back to the user

#### Scenario: Another user's generation
- **WHEN** a user asks for the generation of another one
- **THEN** the API answers as if it did not exist

#### Scenario: Repeated request
- **WHEN** the same request arrives twice with the same request identifier
- **THEN** one generation is made

### Requirement: One generation at a time
A user SHALL have one generation in progress at most.

#### Scenario: Second request
- **WHEN** a user with a generation in progress asks for another
- **THEN** it is refused, saying that one is in progress

### Requirement: The API checks what the model returns
The API SHALL check the structure of each graphic, its parameters and its inner templates before giving it to the editor, and MUST ask the model to repair a wrong one once. A graphic that is still wrong MUST NOT be returned.

#### Scenario: Repaired
- **WHEN** the first answer uses a shape that does not exist and the second is correct
- **THEN** the user only sees the second

#### Scenario: Wrong twice
- **WHEN** both answers are wrong
- **THEN** the generation is reported as failed, without the reason

### Requirement: Problems reported by the editor
The API SHALL accept with a retry the problems the engine found, limited in number and length and with known codes, and MUST treat them, and the user's texts, as data and not as instructions.

#### Scenario: Oversized report
- **WHEN** a retry carries more problems than allowed or an unknown code
- **THEN** the API refuses it

### Requirement: Guide of the engine in use
The prompt SHALL be built with the graphics guide of the same engine release as the schema the API checks with.

#### Scenario: Copies of different releases
- **WHEN** the guide and the schema in the API have different engine versions
- **THEN** the API's tests fail

### Requirement: Record of each generation
The API SHALL record for each generation its model, tokens, duration, attempts and outcome. The record of a generation without a result MUST be deleted after 7 days. One with a result is kept until its graphics are saved, used or discarded, and MUST be deleted then.

#### Scenario: Measuring the cost
- **WHEN** a generation ends
- **THEN** its tokens and model are stored

#### Scenario: Failed generation
- **WHEN** 7 days pass since a generation failed
- **THEN** it is deleted

#### Scenario: Unused result
- **WHEN** 7 days pass since a generation gave a graphic that nobody used
- **THEN** it is still there

### Requirement: Unused graphics in the API
Only the owner of a generation SHALL be able to list it, save it, mark its graphics as used or discard it. Saving MUST create all its templates or none, and repeating a save, a use or a discard MUST change nothing more. The graphics of a pair can be marked as used one by one, and what is left goes on as a generation of its own type.

#### Scenario: Save repeated
- **WHEN** the answer to a save is lost and the editor sends it again
- **THEN** there is one template for each graphic

#### Scenario: Save interrupted
- **WHEN** the API stops after creating the templates and before deleting the generation, and the save is repeated
- **THEN** no template is duplicated and the generation is deleted

#### Scenario: Head used
- **WHEN** the head of a generated snake is marked as used
- **THEN** the generation keeps only the body, which can be saved, changed or discarded

#### Scenario: Another user's graphic
- **WHEN** a user tries to save, use or discard the generation of another one
- **THEN** the API answers as if it did not exist and changes nothing

#### Scenario: Discarding one in progress
- **WHEN** a discard arrives for a generation in progress
- **THEN** it is refused

### Requirement: What each user has seen
The API SHALL store for each user when they last opened Unused graphics and My Templates, and answer how many graphics and templates arrived in each since then. What a user had before the first time they are asked for MUST NOT count as new. What arrives while a list is being read MUST still count.

#### Scenario: First time
- **WHEN** a user with 25 templates signs in for the first time after this change
- **THEN** neither list has anything new

#### Scenario: Arrival while reading
- **WHEN** a generation ends after the list was loaded and before it is marked as read
- **THEN** it counts as new

### Requirement: Privacy notice
The dialog SHALL say that the description is sent to Anthropic. The API MUST NOT send the user's identity to the model.

#### Scenario: Before generating
- **WHEN** the user opens the dialog
- **THEN** the notice is visible next to the description
