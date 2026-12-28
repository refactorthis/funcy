# function-url

The smallest possible funcy deployment: a single lambda handler exposed via a
[Lambda Function URL](https://docs.aws.amazon.com/lambda/latest/dg/urls-configuration.html).
No framework, no infrastructure code.

## The code

See [src/handler.ts](./src/handler.ts) — a typed, validated POST endpoint with CORS and
security headers, in ~30 lines.

## Deploy it

```sh
# bundle (tree-shakes: only the middlewares you import ship)
pnpm dlx esbuild src/handler.ts --bundle --platform=node --format=cjs --outfile=dist/handler.cjs --external:@aws-sdk/*

# create the lambda and attach a function url
aws lambda create-function \
  --function-name funcy-example \
  --runtime nodejs22.x --handler handler.handler --zip-file fileb://function.zip \
  --role arn:aws:iam::<account>:role/<lambda-role>

aws lambda create-function-url-config \
  --function-name funcy-example --auth-type NONE
```

Try it:

```sh
curl -X POST "$FUNCTION_URL" -H 'content-type: application/json' -d '{"name":"Ada","age":36}'
```

Send an invalid body and you get a structured 400 with validation details.
