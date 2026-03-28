# Template Usage Guide

This repository serves as the official boilerplate for creating new API microservices at BlueRival.

The template is 99% boilerplate, framework and tooling that is business case agnostic relative to REST API services. The
other 1% (or less) is just some key examples on how some business logic might look in terms of authentication, route
controllers, and business logic services.

Those examples are in these files (and related specs/modules/etc):

.env.example
src/auth/services/auth.service.ts
src/rest/controllers/v1.controller.ts
src/services/example/service.ts

All methods below assume you are naming your new service 'my-new-service'. Obviously, use your real service name for
these steps.

## Manual Setup Instructions

Follow these steps to initialize your new service:

**1. Clone the template repository**

   ```bash
   git clone git@github.com:BlueRival/api_service_template.git my-new-service
   cd my-new-service
   ```

**2. Reinitialize Git**

When creating an instance of the template, we don't want to edit the template. We want to edit the copy. So we clear out
the .git directory for the template, and connect the directory to the git repo for the new service.

   ```bash
   rm -rf .git
   git init -b main
   ```

**3. Set the correct service name**

    ### Package.json

    * Change `name` to your new service name
    * Update `description`
    * Reset `version` to `0.0.1`

    ### README.md

    * Make sure to replace instances of `api-service-template` with `my-new-service`.
    * Make sure to replace instances of `API Service Template` with `My New Service`.
    * Look for other variations of naming format and replace them as well.

    ### Other files

    * It is possible other files may need to have content renamed.
    * Search for `api-service-template` throughout sub-directories and replace with `my-new-service`.
    * Search for `API Service Template` throughout sub-directories and replace with `My New Service`.
    * Search for any other variations of naming format and replace them as well and rename them accordingingly.

**4. Make your initial commit**

This just gets the name changes locked in. There are some other boiler plate files to address before the template is
really in a vanilla state for the new service, but we will commit those changes later.

   ```bash
   git add .
   git commit -m "Initial commit from template"
   ```

**5. Set the new remote origin**

Now its time to connect the new local repository to the remote git repo for the new service, and merge the git histories
without clobbering any of the template files we just added.

   ```bash
   git remote add origin <your git remote repo URL here>
   git remote -v
   git fetch origin
   git merge origin/main --allow-unrelated-histories -s ours
   ```

**6. Clean up Example Code**

The template comes with some example code that you should remove or modify or at least comment on if you plan to re-use
it later.

    * Review and remove example code in `src/services/example`
    * Review and remove example controllers in `src/rest/controllers`
    * Modify or remove the example API key guard in `src/rest/guards/api-auth.guard.ts`
    * Remove the sample config for auth in `.env.example` if you will not be using that form of auth (and you probably aren't).

**7. Finalize Documentation**

    * Delete this `TEMPLATE.md` file. Good bye cruel world!

**8. Make your finaly setup commit**

   ```bash
   git add .
   git commit -m "Ready for prime time"
   ```

**9. Push to remote (Optional)**

    The new service is not ready to be built out. None of the changes have been pushed to the remote repo yet. 

    If you used AI to setup the template, make sure to review everything manually before pushin to the remote.

    Once you are satisfied with the template setup, push the changes to the remote repo.

## AI Setup Instructions

This is last on purpose, because you should have read the manual instructions before you try AI option. It is on you to
verify what AI attempts in the template setup.

Here are the steps for using AI to finish setting up the new service.

**1. Clone the template repository**

   ```bash
   git clone git@github.com:BlueRival/api_service_template.git
   cd my-new-service
   rm -rf .git # we don't want to edit the template, we will setup a different repo for the new service
   ```

**2. Call AI**

Open the checked out template in the my-new-service directory using your IDE, and in the AI console send this prompt
after editing the service name, Git repo URL and indicating if the remote repo is initialized with a first commit or
not.

   ```text
   This is a checkout of an API service template.
   
   I need you to follow the manual instrstuctions in TEMPLATE.md to finish setting up this service.
   
   I already followed step 1 in 'Manual Setup Instructions', and cloned the template repo into the current directory.
   
   Please follow the rest of the steps in 'Manual Setup Instructions' starting with number 2.
   
   If you find anything in the instructions that is not aligning, please prompt me to provider clarity instead of making
   a risky assumption.
   
   The name of the new service is 'my-new-service'.
   
   The Git repo URL for the new service is 'git@github.com:BlueRival/api_service_template.git'
   ```
