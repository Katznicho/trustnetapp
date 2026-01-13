# Customer Onboarding JSON Format

## API Endpoint
`POST /CreateCustomer`

## Request Body
```json
{
  "customerJson": "<stringified JSON>",
  "agentId": "<agent_id>"
}
```

## Customer JSON Structure

The `customerJson` field contains a **stringified JSON object** with the following structure:

```json
{
  "agentId": "string",
  "fullName": "string",
  "phoneNo": "string",
  "email": "string",
  "address": "string",
  "nationalId": "string",
  "idType": "national_id | passport | driving_license",
  "idFrontImage": "data:image/jpeg;base64,<base64_string>",
  "idBackImage": "data:image/jpeg;base64,<base64_string> | empty string"
}
```

## Field Details

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `agentId` | string | Yes | The ID of the agent creating the customer |
| `fullName` | string | Yes | Customer's full name |
| `phoneNo` | string | Yes | Customer's phone number |
| `email` | string | No | Customer's email address (can be empty string) |
| `address` | string | No | Customer's address (can be empty string) |
| `nationalId` | string | Yes | ID number (National ID, Passport, or Driving License number) |
| `idType` | string | Yes | Type of ID: `"national_id"`, `"passport"`, or `"driving_license"` |
| `idFrontImage` | string | Yes | Front image of ID document as base64 string with data URI prefix |
| `idBackImage` | string | Conditional | Back image of ID document (required only for `national_id`, empty string for others) |

## Example JSON

### National ID (with back image)
```json
{
  "agentId": "AGENT123",
  "fullName": "John Doe",
  "phoneNo": "256761000259",
  "email": "john.doe@example.com",
  "address": "123 Main Street, Kampala",
  "nationalId": "CM123456789",
  "idType": "national_id",
  "idFrontImage": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ...",
  "idBackImage": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ..."
}
```

### Passport (no back image)
```json
{
  "agentId": "AGENT123",
  "fullName": "Jane Smith",
  "phoneNo": "256759921002",
  "email": "jane.smith@example.com",
  "address": "456 Oak Avenue, Entebbe",
  "nationalId": "P12345678",
  "idType": "passport",
  "idFrontImage": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ...",
  "idBackImage": ""
}
```

### Driving License (no back image)
```json
{
  "agentId": "AGENT123",
  "fullName": "Peter Ochieng",
  "phoneNo": "256704255033",
  "email": "",
  "address": "",
  "nationalId": "DL98765432",
  "idType": "driving_license",
  "idFrontImage": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ...",
  "idBackImage": ""
}
```

## Notes

1. **Image Format**: Images are sent as base64 strings with the data URI prefix `data:image/jpeg;base64,` followed by the base64 encoded image data.

2. **Back Image Requirement**: 
   - `national_id`: `idBackImage` is required (contains base64 string)
   - `passport`: `idBackImage` is empty string
   - `driving_license`: `idBackImage` is empty string

3. **Stringified JSON**: The entire customer object is stringified and sent as the `customerJson` field in the request body.

4. **Optional Fields**: `email` and `address` can be empty strings if not provided.

## Next Steps (After Backend Processing)

1. **Phone Verification**: Backend should send OTP to customer's phone
2. **OTP Verification**: Customer verifies phone number
3. **Final Registration**: Customer account is activated


